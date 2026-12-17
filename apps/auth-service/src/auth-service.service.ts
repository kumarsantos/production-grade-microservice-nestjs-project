import { DatabaseService, users } from '@app/database';
import { KAFKA_SERVICE, KAFKA_TOPICS } from '@app/kafka';
import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ClientKafka } from '@nestjs/microservices';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import { firstValueFrom } from 'rxjs';
import { LoginDto, RegisterDto } from '@app/common';

function getErrorDetails(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) {
    return { message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}

function extractPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }

  const record = error as { code?: unknown; cause?: { code?: unknown } };
  if (typeof record.code === 'string') {
    return record.code;
  }
  if (
    record.cause &&
    typeof record.cause === 'object' &&
    typeof record.cause.code === 'string'
  ) {
    return record.cause.code;
  }

  return undefined;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(KAFKA_SERVICE) private readonly kafkaClient: ClientKafka,
    private readonly dbService: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  onModuleInit() {
    this.kafkaClient.connect().catch((err: unknown) => {
      const { message } = getErrorDetails(err);
      this.logger.warn(
        `Kafka broker unavailable (${message}). The service will keep serving requests.`,
      );
    });
  }

  async register(payload: RegisterDto) {
    const { email, password, username } = payload;
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const existingUser = await this.dbService.dbClient
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (existingUser.length > 0) {
        throw new ConflictException('User already exists!');
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const inserted = await this.dbService.dbClient
        .insert(users)
        .values({
          username: username.trim(),
          email: normalizedEmail,
          password: hashedPassword,
        })
        .returning({
          id: users.id,
          email: users.email,
          username: users.username,
          createdAt: users.createdAt,
        });

      const createdUser = inserted[0];
      if (!createdUser) {
        throw new InternalServerErrorException('User creation failed');
      }

      try {
        await firstValueFrom(
          this.kafkaClient.emit(KAFKA_TOPICS.USER_REGISTERED, {
            userId: createdUser.id,
            email: createdUser.email,
            username: createdUser.username,
            timestamp: createdUser.createdAt,
          }),
        );
      } catch (kafkaError: unknown) {
        const { message, stack } = getErrorDetails(kafkaError);
        this.logger.error(
          `User ${createdUser.id} created, but failed to emit ${KAFKA_TOPICS.USER_REGISTERED}: ${message}`,
          stack,
        );
      }

      return {
        message: 'User registered successfully',
        user: {
          id: createdUser.id,
          email: createdUser.email,
          username: createdUser.username,
        },
      };
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }

      const pgCode = extractPgErrorCode(error);
      if (pgCode === '23505') {
        throw new ConflictException('User already exists!');
      }

      const { message, stack } = getErrorDetails(error);
      this.logger.error(
        `Unexpected error during registration: ${message}`,
        stack,
      );
      throw new InternalServerErrorException('Internal server error');
    }
  }

  async login(payload: LoginDto) {
    const { email, password } = payload;
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const [user] = await this.dbService.dbClient
        .select()
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      const passwordMatches = user
        ? await bcrypt.compare(password, user.password)
        : false;

      if (!user || !passwordMatches) {
        throw new UnauthorizedException('Invalid credentials!');
      }

      const payload = { sub: user.id, email: user.email, role: user.role };
      const accessToken = await this.jwtService.signAsync(payload, {
        expiresIn: '15m',
      });
      const refreshToken = await this.jwtService.signAsync(
        { ...payload, type: 'refresh' },
        { expiresIn: '7d' },
      );

      try {
        await firstValueFrom(
          this.kafkaClient.emit(KAFKA_TOPICS.USER_LOGIN, {
            userId: user.id,
            timestamp: new Date().toISOString(),
          }),
        );
      } catch (kafkaError: unknown) {
        const { message, stack } = getErrorDetails(kafkaError);
        this.logger.error(
          `User ${user.id} logged in, but failed to emit ${KAFKA_TOPICS.USER_LOGIN}: ${message}`,
          stack,
        );
      }

      return {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        },
      };
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }

      const { message, stack } = getErrorDetails(error);
      this.logger.error(`Unexpected error during login: ${message}`, stack);
      throw new InternalServerErrorException('Internal server error');
    }
  }

  async getProfile(userId: string) {
    const [user] = await this.dbService.dbClient
      .select({
        id: users.id,
        email: users.email,
        username: users.username,
        role: users.role,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new NotFoundException('User not found!');
    }
    return user;
  }
}

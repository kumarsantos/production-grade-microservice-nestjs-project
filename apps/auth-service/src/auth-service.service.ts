import { DatabaseService, users } from '@app/database';
import {
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import {
  IssuedTokens,
  LoginDto,
  RegisterDto,
  extractPgErrorCode,
  getErrorDetails,
} from '@app/common';
import { AuthEventsService } from './auth-events.service';
import { TokenService } from './token.service';

const DUMMY_PASSWORD_HASH =
  '$2b$10$jf5CKdQe/v634YlTM/OF5.s1rlckl/SH6kL1muYd/TzxnrMvX5ziC';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly dbService: DatabaseService,
    private readonly tokenService: TokenService,
    private readonly authEvents: AuthEventsService,
  ) {}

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

      await this.authEvents.publishUserRegistered(createdUser);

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

  async login(payload: LoginDto): Promise<IssuedTokens> {
    const { email, password } = payload;
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const [user] = await this.dbService.dbClient
        .select()
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      const passwordMatches = await bcrypt.compare(
        password,
        user?.password ?? DUMMY_PASSWORD_HASH,
      );

      if (!user || !passwordMatches) {
        throw new UnauthorizedException('Invalid credentials!');
      }

      const tokens = await this.tokenService.issueTokenPair(user);
      await this.authEvents.publishUserLogin(user.id);

      return tokens;
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }

      const { message, stack } = getErrorDetails(error);
      this.logger.error(`Unexpected error during login: ${message}`, stack);
      throw new InternalServerErrorException('Internal server error');
    }
  }

  async refreshTokens(rawRefreshToken: string): Promise<IssuedTokens> {
    try {
      return await this.tokenService.rotateRefreshToken(rawRefreshToken);
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }

      const { message, stack } = getErrorDetails(error);
      this.logger.error(
        `Unexpected error during token refresh: ${message}`,
        stack,
      );
      throw new InternalServerErrorException('Internal server error');
    }
  }

  async logout(rawRefreshToken: string): Promise<{ message: string }> {
    try {
      await this.tokenService.revokeRefreshToken(rawRefreshToken);
      return { message: 'Logged out successfully' };
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }

      const { message, stack } = getErrorDetails(error);
      this.logger.error(`Unexpected error during logout: ${message}`, stack);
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

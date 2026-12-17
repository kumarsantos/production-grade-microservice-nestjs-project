import { KAFKA_SERVICE, KAFKA_TOPICS } from '@app/kafka';
import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { getErrorDetails } from '@app/common';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AuthEventsService implements OnModuleInit {
  private readonly logger = new Logger(AuthEventsService.name);

  constructor(
    @Inject(KAFKA_SERVICE) private readonly kafkaClient: ClientKafka,
  ) {}

  onModuleInit() {
    this.kafkaClient.connect().catch((err: unknown) => {
      const { message } = getErrorDetails(err);
      this.logger.warn(
        `Kafka broker unavailable (${message}). The service will keep serving requests.`,
      );
    });
  }

  async publishUserRegistered(user: {
    id: string;
    email: string;
    username: string;
    createdAt: Date;
  }): Promise<void> {
    try {
      await firstValueFrom(
        this.kafkaClient.emit(KAFKA_TOPICS.USER_REGISTERED, {
          userId: user.id,
          email: user.email,
          username: user.username,
          timestamp: user.createdAt,
        }),
      );
    } catch (kafkaError: unknown) {
      const { message, stack } = getErrorDetails(kafkaError);
      this.logger.error(
        `User ${user.id} created, but failed to emit ${KAFKA_TOPICS.USER_REGISTERED}: ${message}`,
        stack,
      );
    }
  }

  async publishUserLogin(userId: string): Promise<void> {
    try {
      await firstValueFrom(
        this.kafkaClient.emit(KAFKA_TOPICS.USER_LOGIN, {
          userId,
          timestamp: new Date().toISOString(),
        }),
      );
    } catch (kafkaError: unknown) {
      const { message, stack } = getErrorDetails(kafkaError);
      this.logger.error(
        `User ${userId} logged in, but failed to emit ${KAFKA_TOPICS.USER_LOGIN}: ${message}`,
        stack,
      );
    }
  }
}

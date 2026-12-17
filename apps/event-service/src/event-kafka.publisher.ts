import { KAFKA_SERVICE } from '@app/kafka';
import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { getErrorDetails } from '@app/common';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class EventKafkaPublisher implements OnModuleInit {
  private readonly logger = new Logger(EventKafkaPublisher.name);

  constructor(
    @Inject(KAFKA_SERVICE) private readonly kafkaClient: ClientKafka,
  ) {}

  onModuleInit(): void {
    this.kafkaClient.connect().catch((err: unknown) => {
      const { message } = getErrorDetails(err);
      this.logger.warn(
        `Kafka broker unavailable (${message}). The service will keep serving requests.`,
      );
    });
  }

  async publish(
    topic: string,
    payload: Record<string, unknown>,
    errorMessage: string,
  ): Promise<void> {
    try {
      await firstValueFrom(this.kafkaClient.emit(topic, payload));
    } catch (error: unknown) {
      const { message, stack } = getErrorDetails(error);
      this.logger.error(`${errorMessage}: ${message}`, stack);
      throw new InternalServerErrorException(errorMessage);
    }
  }
}

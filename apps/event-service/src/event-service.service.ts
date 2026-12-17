import { CreateEventDto, UpdateEventDto } from '@app/common';
import { DatabaseService, Event, events, NewEvent } from '@app/database';
import { KAFKA_SERVICE, KAFKA_TOPICS } from '@app/kafka';
import {
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { eq } from 'drizzle-orm';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class EventServiceService implements OnModuleInit {
  private readonly logger = new Logger(EventServiceService.name);

  constructor(
    @Inject(KAFKA_SERVICE) private readonly kafkaClient: ClientKafka,
    private readonly dbService: DatabaseService,
  ) {}

  onModuleInit(): void {
    this.kafkaClient.connect().catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Kafka broker unavailable (${message}). The service will keep serving requests.`,
      );
    });
  }

  async createEvent(
    payload: CreateEventDto,
    organizerId: string,
  ): Promise<NewEvent> {
    const [event] = await this.dbService.dbClient
      .insert(events)
      .values({
        ...payload,
        date: new Date(payload.date),
        organizerId,
      })
      .returning();

    await this.publishKafkaEvent(
      KAFKA_TOPICS.EVENT_CREATED,
      {
        eventId: event.id,
        organizerId: event.organizerId,
        title: event.title,
        timestamp: new Date().toISOString(),
      },
      'Failed to publish event creation',
    );

    return event;
  }

  async findAll(): Promise<Event[]> {
    return this.dbService.dbClient
      .select()
      .from(events)
      .where(eq(events.status, 'PUBLISHED'));
  }

  async findOne(eventId: string): Promise<Event> {
    const [event] = await this.dbService.dbClient
      .select()
      .from(events)
      .where(eq(events.id, eventId));

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    return event;
  }

  async update(
    eventId: string,
    updatePayload: UpdateEventDto,
    userId: string,
    userRole: string,
  ): Promise<Event> {
    const event = await this.findOne(eventId);
    this.assertCanModify(event, userId, userRole, 'update');

    const { date, ...rest } = updatePayload;
    const [updated] = await this.dbService.dbClient
      .update(events)
      .set({
        ...rest,
        ...(date !== undefined ? { date: new Date(date) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(events.id, eventId))
      .returning();

    await this.publishKafkaEvent(
      KAFKA_TOPICS.EVENT_UPDATED,
      {
        eventId: updated.id,
        changes: Object.keys(updatePayload),
        timestamp: new Date().toISOString(),
      },
      'Failed to publish event update',
    );

    return updated;
  }

  async publish(
    eventId: string,
    userId: string,
    userRole: string,
  ): Promise<Event> {
    const event = await this.findOne(eventId);
    this.assertCanModify(event, userId, userRole, 'publish');

    const [published] = await this.dbService.dbClient
      .update(events)
      .set({ status: 'PUBLISHED', updatedAt: new Date() })
      .where(eq(events.id, eventId))
      .returning();

    // Consider emitting an EVENT_PUBLISHED topic here if downstream services need it.
    return published;
  }

  async cancel(
    eventId: string,
    userId: string,
    userRole: string,
  ): Promise<Event> {
    const event = await this.findOne(eventId);
    this.assertCanModify(event, userId, userRole, 'cancel');

    const [cancelled] = await this.dbService.dbClient
      .update(events)
      .set({ status: 'CANCELLED', updatedAt: new Date() })
      .where(eq(events.id, eventId))
      .returning();

    await this.publishKafkaEvent(
      KAFKA_TOPICS.EVENT_CANCELLED,
      {
        eventId: cancelled.id,
        organizerId: cancelled.organizerId,
        status: cancelled.status,
        timestamp: new Date().toISOString(),
      },
      'Failed to publish event cancellation',
    );

    return cancelled;
  }

  async findMyEvents(organizerId: string): Promise<Event[]> {
    return await this.dbService.dbClient
      .select()
      .from(events)
      .where(eq(events.organizerId, organizerId));
  }

  private assertCanModify(
    event: Event,
    userId: string,
    userRole: string,
    action: 'update' | 'publish' | 'cancel',
  ): void {
    if (event.organizerId !== userId && userRole !== 'ADMIN') {
      throw new ForbiddenException(
        `You are not authorized to ${action} this event`,
      );
    }
  }

  private async publishKafkaEvent(
    topic: string,
    payload: Record<string, unknown>,
    errorMessage: string,
  ): Promise<void> {
    try {
      await firstValueFrom(this.kafkaClient.emit(topic, payload));
    } catch (error: unknown) {
      this.logger.error(
        errorMessage,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(errorMessage);
    }
  }
}

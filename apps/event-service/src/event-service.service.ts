import { CreateEventDto, UpdateEventDto } from '@app/common';
import { DatabaseService, Event, events, NewEvent } from '@app/database';
import { KAFKA_TOPICS } from '@app/kafka';
import { Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { EventAccessPolicy } from './event-access.policy';
import { EventKafkaPublisher } from './event-kafka.publisher';

@Injectable()
export class EventServiceService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly accessPolicy: EventAccessPolicy,
    private readonly kafkaPublisher: EventKafkaPublisher,
  ) {}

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

    await this.kafkaPublisher.publish(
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

  async findPublishedOne(eventId: string): Promise<Event> {
    const [event] = await this.dbService.dbClient
      .select()
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.status, 'PUBLISHED')));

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
    this.accessPolicy.assertCanModify(event, userId, userRole, 'update');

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

    await this.kafkaPublisher.publish(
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
    this.accessPolicy.assertCanModify(event, userId, userRole, 'publish');

    const [published] = await this.dbService.dbClient
      .update(events)
      .set({ status: 'PUBLISHED', updatedAt: new Date() })
      .where(eq(events.id, eventId))
      .returning();

    return published;
  }

  async cancel(
    eventId: string,
    userId: string,
    userRole: string,
  ): Promise<Event> {
    const event = await this.findOne(eventId);
    this.accessPolicy.assertCanModify(event, userId, userRole, 'cancel');

    const [cancelled] = await this.dbService.dbClient
      .update(events)
      .set({ status: 'CANCELLED', updatedAt: new Date() })
      .where(eq(events.id, eventId))
      .returning();

    await this.kafkaPublisher.publish(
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
}

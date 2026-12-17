import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { CreateEventDto, SERVICES_PORT, UpdateEventDto } from '@app/common';
import { forwardUpstreamRequest } from '../common/upstream-request.util';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);
  private readonly eventServiceUrl = `http://localhost:${SERVICES_PORT.EVENTS_SERVICE}`;

  constructor(private readonly httpService: HttpService) {}

  createEvent(
    data: CreateEventDto,
    userId: string,
    userRole: string,
  ): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.post<any>(`${this.eventServiceUrl}`, data, {
        headers: {
          'x-user-id': userId,
          'x-user-role': userRole,
        },
      }),
      this.logger,
      'Events',
    );
  }

  updateEvent(
    data: UpdateEventDto,
    eventId: string,
    userId: string,
    userRole: string,
  ): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.put<any>(`${this.eventServiceUrl}/${eventId}`, data, {
        headers: {
          'x-user-id': userId,
          'x-user-role': userRole,
        },
      }),
      this.logger,
      'Events',
    );
  }

  cancelEvent(eventId: string, userId: string, userRole: string): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.post<any>(
        `${this.eventServiceUrl}/${eventId}/cancel`,
        {},
        {
          headers: {
            'x-user-id': userId,
            'x-user-role': userRole,
          },
        },
      ),
      this.logger,
      'Events',
    );
  }

  publishEvent(
    eventId: string,
    userId: string,
    userRole: string,
  ): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.post<any>(
        `${this.eventServiceUrl}/${eventId}/publish`,
        {},
        {
          headers: {
            'x-user-id': userId,
            'x-user-role': userRole,
          },
        },
      ),
      this.logger,
      'Events',
    );
  }

  findAll(): Promise<any[]> {
    return forwardUpstreamRequest(
      this.httpService.get<any[]>(`${this.eventServiceUrl}`),
      this.logger,
      'Events',
    );
  }

  findMyEvents(userId: string): Promise<any[]> {
    return forwardUpstreamRequest(
      this.httpService.get<any[]>(`${this.eventServiceUrl}/my-events`, {
        headers: {
          'x-user-id': userId,
        },
      }),
      this.logger,
      'Events',
    );
  }

  findOneById(eventId: string): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.get<any>(`${this.eventServiceUrl}/${eventId}`),
      this.logger,
      'Events',
    );
  }
}

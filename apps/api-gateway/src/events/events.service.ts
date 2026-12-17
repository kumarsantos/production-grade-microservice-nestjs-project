import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { CreateEventDto, SERVICES_PORT, UpdateEventDto } from '@app/common';
import { forwardUpstreamRequest } from '../common/upstream-request.util';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);
  private readonly eventServiceUrl = `http://localhost:${SERVICES_PORT.EVENTS_SERVICE}`;

  constructor(private readonly httpService: HttpService) {}

  createEvent(data: CreateEventDto, accessToken: string): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.post<any>(`${this.eventServiceUrl}`, data, {
        headers: this.authorizationHeaders(accessToken),
      }),
      this.logger,
      'Events',
    );
  }

  updateEvent(
    data: UpdateEventDto,
    eventId: string,
    accessToken: string,
  ): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.put<any>(`${this.eventServiceUrl}/${eventId}`, data, {
        headers: this.authorizationHeaders(accessToken),
      }),
      this.logger,
      'Events',
    );
  }

  cancelEvent(eventId: string, accessToken: string): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.post<any>(
        `${this.eventServiceUrl}/${eventId}/cancel`,
        {},
        {
          headers: this.authorizationHeaders(accessToken),
        },
      ),
      this.logger,
      'Events',
    );
  }

  publishEvent(eventId: string, accessToken: string): Promise<any> {
    return forwardUpstreamRequest(
      this.httpService.post<any>(
        `${this.eventServiceUrl}/${eventId}/publish`,
        {},
        {
          headers: this.authorizationHeaders(accessToken),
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

  findMyEvents(accessToken: string): Promise<any[]> {
    return forwardUpstreamRequest(
      this.httpService.get<any[]>(`${this.eventServiceUrl}/my-events`, {
        headers: this.authorizationHeaders(accessToken),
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

  private authorizationHeaders(accessToken: string): {
    Authorization: string;
  } {
    return { Authorization: `Bearer ${accessToken}` };
  }
}

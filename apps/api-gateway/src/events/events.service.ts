import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { CreateEventDto, SERVICES_PORT, UpdateEventDto } from '@app/common';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);
  private readonly eventServiceUrl = `http://localhost:${SERVICES_PORT.EVENTS_SERVICE}`;

  constructor(private readonly httpService: HttpService) {}

  async createEvent(
    data: CreateEventDto,
    userId: string,
    userRole: string,
  ): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.post<any>(`${this.eventServiceUrl}`, data, {
          headers: {
            'x-user-id': userId,
            'x-user-role': userRole,
          },
        }),
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  async updateEvent(
    data: UpdateEventDto,
    eventId: string,
    userId: string,
    userRole: string,
  ): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.put<any>(`${this.eventServiceUrl}/${eventId}`, data, {
          headers: {
            'x-user-id': userId,
            'x-user-role': userRole,
          },
        }),
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  async cancelEvent(
    eventId: string,
    userId: string,
    userRole: string,
  ): Promise<any> {
    try {
      const response = await firstValueFrom(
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
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  async publishEvent(
    eventId: string,
    userId: string,
    userRole: string,
  ): Promise<any> {
    try {
      const response = await firstValueFrom(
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
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  async findAll(): Promise<any[]> {
    try {
      const response = await firstValueFrom(
        this.httpService.get<any[]>(`${this.eventServiceUrl}`),
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  async findMyEvents(userId: string): Promise<any[]> {
    try {
      const response = await firstValueFrom(
        this.httpService.get<any[]>(`${this.eventServiceUrl}/my-events`, {
          headers: {
            'x-user-id': userId,
          },
        }),
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  async findOneById(eventId: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.get<any>(`${this.eventServiceUrl}/${eventId}`),
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  private handleError(error: unknown): never {
    if (isAxiosError(error) && error.response) {
      throw new HttpException(
        error.response.data as string | Record<string, unknown>,
        error.response.status,
      );
    }

    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    this.logger.error(`Auth HTTP client error: ${message}`, stack);

    throw new ServiceUnavailableException('Auth service is unavailable');
  }
}

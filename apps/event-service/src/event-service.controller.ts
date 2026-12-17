import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { EventServiceService } from './event-service.service';
import { CreateEventDto, UpdateEventDto } from '@app/common';

@Controller()
export class EventServiceController {
  constructor(private readonly eventServiceService: EventServiceService) {}

  @Post()
  createEvent(
    @Body() payload: CreateEventDto,
    @Headers('x-user-id') organizerId: string,
  ) {
    return this.eventServiceService.createEvent(payload, organizerId);
  }

  @Get()
  findAll() {
    return this.eventServiceService.findAll();
  }

  @Get('my-events')
  findMyEvents(@Headers('x-user-id') userId: string) {
    return this.eventServiceService.findMyEvents(userId);
  }

  @Get(':id')
  findEventById(@Param('id', ParseUUIDPipe) eventId: string) {
    return this.eventServiceService.findOne(eventId);
  }

  @Put(':id')
  updateEvent(
    @Body() payload: UpdateEventDto,
    @Headers('x-user-id') organizerId: string,
    @Headers('x-user-role') userRole: string,
    @Param('id', ParseUUIDPipe) eventId: string,
  ) {
    return this.eventServiceService.update(
      eventId,
      payload,
      organizerId,
      userRole,
    );
  }

  @Post(':id/publish')
  publishEvent(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Headers('x-user-id') userId: string,
    @Headers('x-user-role') userRole: string,
  ) {
    return this.eventServiceService.publish(eventId, userId, userRole);
  }

  @Post(':id/cancel')
  cancelEvent(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Headers('x-user-id') userId: string,
    @Headers('x-user-role') userRole: string,
  ) {
    return this.eventServiceService.cancel(eventId, userId, userRole);
  }
}

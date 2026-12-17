import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { EventServiceService } from './event-service.service';
import { CreateEventDto, UpdateEventDto } from '@app/common';
import type { AuthenticatedRequest } from '@app/common';

@Controller()
export class EventServiceController {
  constructor(private readonly eventServiceService: EventServiceService) {}

  @Post()
  @UseGuards(AuthGuard('jwt'))
  createEvent(
    @Body() payload: CreateEventDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.eventServiceService.createEvent(payload, req.user.userId);
  }

  @Get()
  findAll() {
    return this.eventServiceService.findAll();
  }

  @Get('my-events')
  @UseGuards(AuthGuard('jwt'))
  findMyEvents(@Request() req: AuthenticatedRequest) {
    return this.eventServiceService.findMyEvents(req.user.userId);
  }

  @Get(':id')
  findEventById(@Param('id', ParseUUIDPipe) eventId: string) {
    return this.eventServiceService.findPublishedOne(eventId);
  }

  @Put(':id')
  @UseGuards(AuthGuard('jwt'))
  updateEvent(
    @Body() payload: UpdateEventDto,
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) eventId: string,
  ) {
    return this.eventServiceService.update(
      eventId,
      payload,
      req.user.userId,
      req.user.role,
    );
  }

  @Post(':id/publish')
  @UseGuards(AuthGuard('jwt'))
  publishEvent(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.eventServiceService.publish(
      eventId,
      req.user.userId,
      req.user.role,
    );
  }

  @Post(':id/cancel')
  @UseGuards(AuthGuard('jwt'))
  cancelEvent(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.eventServiceService.cancel(
      eventId,
      req.user.userId,
      req.user.role,
    );
  }
}

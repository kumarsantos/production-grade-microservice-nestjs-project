import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { getAccessTokenFromRequest } from '@app/common';
import { EventsService } from './events.service';
import { CreateEventDto, UpdateEventDto } from '@app/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('events')
export class EventsController {
  constructor(private readonly eventService: EventsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  createEvent(@Body() payload: CreateEventDto, @Req() req: Request) {
    return this.eventService.createEvent(payload, this.requireToken(req));
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  updateEvent(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Body() payload: UpdateEventDto,
    @Req() req: Request,
  ) {
    return this.eventService.updateEvent(
      payload,
      eventId,
      this.requireToken(req),
    );
  }

  @Post(':id/publish')
  @UseGuards(JwtAuthGuard)
  publishEvent(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Req() req: Request,
  ) {
    return this.eventService.publishEvent(eventId, this.requireToken(req));
  }

  @Post(':id/cancel')
  @UseGuards(JwtAuthGuard)
  cancelEvent(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Req() req: Request,
  ) {
    return this.eventService.cancelEvent(eventId, this.requireToken(req));
  }

  @Get()
  getAllEvents() {
    return this.eventService.findAll();
  }

  @Get('my-events')
  @UseGuards(JwtAuthGuard)
  getMyEvents(@Req() req: Request) {
    return this.eventService.findMyEvents(this.requireToken(req));
  }

  @Get(':id')
  getEventById(@Param('id', ParseUUIDPipe) eventId: string) {
    return this.eventService.findOneById(eventId);
  }

  private requireToken(request: Request): string {
    const token = getAccessTokenFromRequest(request);
    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }
    return token;
  }
}

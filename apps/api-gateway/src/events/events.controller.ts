import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { EventsService } from './events.service';
import { CreateEventDto, RequestUser, UpdateEventDto } from '@app/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

interface AuthenticatedRequest {
  user: RequestUser;
}

@Controller('events')
export class EventsController {
  constructor(private readonly eventService: EventsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  createEvent(
    @Body() payload: CreateEventDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.eventService.createEvent(
      payload,
      req.user.userId,
      req.user.role,
    );
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  updateEvent(
    @Param('id') eventId: string,
    @Body() payload: UpdateEventDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.eventService.updateEvent(
      payload,
      eventId,
      req.user.userId,
      req.user.role,
    );
  }

  @Post(':id/publish')
  @UseGuards(JwtAuthGuard)
  publishEvent(@Param('id') eventId: string, @Req() req: AuthenticatedRequest) {
    return this.eventService.publishEvent(
      eventId,
      req.user.userId,
      req.user.role,
    );
  }

  @Post(':id/cancel')
  @UseGuards(JwtAuthGuard)
  cancelEvent(@Param('id') eventId: string, @Req() req: AuthenticatedRequest) {
    return this.eventService.cancelEvent(
      eventId,
      req.user.userId,
      req.user.role,
    );
  }

  @Get()
  getAllEvents() {
    return this.eventService.findAll();
  }

  @Get('my-events')
  @UseGuards(JwtAuthGuard)
  getMyEvents(@Req() req: AuthenticatedRequest) {
    return this.eventService.findMyEvents(req.user.userId);
  }

  @Get(':id')
  getEventById(@Param('id') eventId: string) {
    return this.eventService.findOneById(eventId);
  }
}

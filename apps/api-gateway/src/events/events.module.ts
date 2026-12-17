import { Module } from '@nestjs/common';
import { EventsService } from './events.service';
import { HttpModule } from '@nestjs/axios';
import { EventsController } from './events.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [HttpModule, AuthModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}

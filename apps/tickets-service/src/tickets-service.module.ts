import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ThrottleModule } from '@app/common';
import { TicketsServiceController } from './tickets-service.controller';
import { TicketsServiceService } from './tickets-service.service';
import { TicketsConfig } from './config/tickets.config';

@Module({
  imports: [ThrottleModule],
  controllers: [TicketsServiceController],
  providers: [
    TicketsConfig,
    TicketsServiceService,
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
export class TicketsServiceModule {}

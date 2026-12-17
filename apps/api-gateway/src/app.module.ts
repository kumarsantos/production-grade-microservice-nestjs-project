import {
  MiddlewareConsumer,
  Module,
  NestModule,
  ValidationPipe,
} from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { EventsModule } from './events/events.module';
import { GatewayConfig } from './config/gateway.config';
import { OriginPolicy } from './config/origin-policy';
import { NoStoreHeadersMiddleware } from './common/middleware/no-store-headers.middleware';
import { OriginGuardMiddleware } from './common/middleware/origin-guard.middleware';
import { AuthRateLimitService } from './auth/auth-rate-limit.service';
import { AuthRateLimitMiddleware } from './auth/auth-rate-limit.middleware';
import { ThrottleModule } from '@app/common';

@Module({
  imports: [ThrottleModule, AuthModule, EventsModule],
  controllers: [AppController],
  providers: [
    AppService,
    GatewayConfig,
    OriginPolicy,
    AuthRateLimitService,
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
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(
        NoStoreHeadersMiddleware,
        OriginGuardMiddleware,
        AuthRateLimitMiddleware,
      )
      .forRoutes('*');
  }
}

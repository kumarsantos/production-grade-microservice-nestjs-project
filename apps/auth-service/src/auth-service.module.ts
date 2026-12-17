import {
  MiddlewareConsumer,
  Module,
  NestModule,
  ValidationPipe,
} from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { JwtModule, type JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { DatabaseModule } from '@app/database';
import { KafkaModule } from '@app/kafka';
import { ThrottleModule } from '@app/common';
import { AuthServiceController } from './auth-service.controller';
import { AuthService } from './auth-service.service';
import { AuthEventsService } from './auth-events.service';
import { TokenService } from './token.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { AuthConfig } from './config/auth.config';
import { AuthConfigModule } from './config/auth-config.module';
import { NoStoreMiddleware } from './middleware/no-store.middleware';
import { AuthRateLimitMiddleware } from './middleware/auth-rate-limit.middleware';

@Module({
  imports: [
    ThrottleModule,
    KafkaModule.register('auth-service-group'),
    DatabaseModule,
    PassportModule,
    AuthConfigModule,
    JwtModule.registerAsync({
      imports: [AuthConfigModule],
      inject: [AuthConfig],
      useFactory: (config: AuthConfig): JwtModuleOptions => ({
        secret: config.jwtSecret,
        signOptions: { algorithm: 'HS256' },
      }),
    }),
  ],
  controllers: [AuthServiceController],
  providers: [
    AuthService,
    TokenService,
    AuthEventsService,
    JwtStrategy,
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
export class AuthServiceModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(NoStoreMiddleware, AuthRateLimitMiddleware).forRoutes('*');
  }
}

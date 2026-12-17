import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { getJwtSecret, ThrottleModule } from '@app/common';
import { EventServiceController } from './event-service.controller';
import { EventServiceService } from './event-service.service';
import { EventAccessPolicy } from './event-access.policy';
import { EventKafkaPublisher } from './event-kafka.publisher';
import { JwtStrategy } from './strategies/jwt.strategy';
import { DatabaseModule } from '@app/database';
import { KafkaModule } from '@app/kafka';

@Module({
  imports: [
    ThrottleModule,
    DatabaseModule,
    KafkaModule.register('events-service-group'),
    PassportModule,
    JwtModule.register({
      secret: getJwtSecret(),
      signOptions: { algorithm: 'HS256' },
    }),
  ],
  controllers: [EventServiceController],
  providers: [
    EventServiceService,
    EventAccessPolicy,
    EventKafkaPublisher,
    JwtStrategy,
  ],
})
export class EventServiceModule {}

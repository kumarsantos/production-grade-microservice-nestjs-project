import { Module } from '@nestjs/common';
import { EventServiceController } from './event-service.controller';
import { EventServiceService } from './event-service.service';
import { EventAccessPolicy } from './event-access.policy';
import { EventKafkaPublisher } from './event-kafka.publisher';
import { DatabaseModule } from '@app/database';
import { KafkaModule } from '@app/kafka';

@Module({
  imports: [DatabaseModule, KafkaModule.register('events-service-group')],
  controllers: [EventServiceController],
  providers: [EventServiceService, EventAccessPolicy, EventKafkaPublisher],
})
export class EventServiceModule {}

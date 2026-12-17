import { ForbiddenException, Injectable } from '@nestjs/common';
import { Event } from '@app/database';

@Injectable()
export class EventAccessPolicy {
  assertCanModify(
    event: Event,
    userId: string,
    userRole: string,
    action: 'update' | 'publish' | 'cancel',
  ): void {
    if (event.organizerId !== userId && userRole !== 'ADMIN') {
      throw new ForbiddenException(
        `You are not authorized to ${action} this event`,
      );
    }
  }
}

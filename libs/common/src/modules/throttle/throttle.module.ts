import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerModule,
  type ThrottlerModuleOptions,
} from '@nestjs/throttler';
import { getPositiveIntegerConfig } from '../../utils/config.util';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      useFactory: (): ThrottlerModuleOptions => {
        const ttl = getPositiveIntegerConfig('THROTTLE_TTL_MS', 60_000);
        const limit = getPositiveIntegerConfig('THROTTLE_LIMIT', 100);
        return [{ name: 'default', ttl, limit }];
      },
    }),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class ThrottleModule {}

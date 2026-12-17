import {
  Throttle,
  type Resolvable,
  type ThrottlerGenerateKeyFunction,
  type ThrottlerGetTrackerFunction,
} from '@nestjs/throttler';

export interface CustomThrottleOptions {
  limit?: Resolvable<number>;
  ttl?: Resolvable<number>;
  blockDuration?: Resolvable<number>;
  getTracker?: ThrottlerGetTrackerFunction;
  generateKey?: ThrottlerGenerateKeyFunction;
}

export function CustomThrottle(
  options: CustomThrottleOptions,
): MethodDecorator & ClassDecorator {
  return Throttle({ default: options });
}

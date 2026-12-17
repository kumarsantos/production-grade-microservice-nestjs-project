import { Injectable } from '@nestjs/common';
import { createRateLimit, normalizeRequestPath } from '@app/common';
import { GatewayConfig } from '../config/gateway.config';

type RateLimitHandler = ReturnType<typeof createRateLimit>;

@Injectable()
export class AuthRateLimitService {
  private readonly limiters: ReadonlyMap<string, RateLimitHandler>;

  constructor(config: GatewayConfig) {
    const { login, register, refresh } = config.authRateLimits;
    this.limiters = new Map<string, RateLimitHandler>([
      ['/auth/login', createRateLimit(login)],
      ['/auth/register', createRateLimit(register)],
      ['/auth/refresh', createRateLimit(refresh)],
    ]);
  }

  getLimiter(path: string): RateLimitHandler | undefined {
    return this.limiters.get(normalizeRequestPath(path));
  }
}

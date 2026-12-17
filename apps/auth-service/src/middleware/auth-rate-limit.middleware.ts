import type { NextFunction, Request, Response } from 'express';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { createRateLimit, getRequestPath } from '@app/common';
import { AuthConfig } from '../config/auth.config';

type RateLimitHandler = ReturnType<typeof createRateLimit>;

@Injectable()
export class AuthRateLimitMiddleware implements NestMiddleware {
  private readonly limiters: ReadonlyMap<string, RateLimitHandler>;

  constructor(config: AuthConfig) {
    const { login, register, refresh } = config.authRateLimits;
    this.limiters = new Map<string, RateLimitHandler>([
      ['/login', createRateLimit(login)],
      ['/register', createRateLimit(register)],
      ['/refresh', createRateLimit(refresh)],
    ]);
  }

  use(request: Request, response: Response, next: NextFunction): void {
    if (request.method !== 'POST') {
      next();
      return;
    }

    const limiter = this.limiters.get(getRequestPath(request));
    if (!limiter) {
      next();
      return;
    }

    limiter(request, response, next);
  }
}

import type { NextFunction, Request, Response } from 'express';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { getRequestPath } from '@app/common';
import { AuthRateLimitService } from './auth-rate-limit.service';

@Injectable()
export class AuthRateLimitMiddleware implements NestMiddleware {
  constructor(private readonly authRateLimitService: AuthRateLimitService) {}

  use(request: Request, response: Response, next: NextFunction): void {
    if (request.method !== 'POST') {
      next();
      return;
    }

    const limiter = this.authRateLimitService.getLimiter(
      getRequestPath(request),
    );
    if (!limiter) {
      next();
      return;
    }

    limiter(request, response, next);
  }
}

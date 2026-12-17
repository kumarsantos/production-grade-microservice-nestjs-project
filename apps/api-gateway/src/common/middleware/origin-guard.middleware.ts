import type { NextFunction, Request, Response } from 'express';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { OriginPolicy } from '../../config/origin-policy';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class OriginGuardMiddleware implements NestMiddleware {
  constructor(private readonly originPolicy: OriginPolicy) {}

  use(request: Request, response: Response, next: NextFunction): void {
    if (SAFE_METHODS.has(request.method)) {
      next();
      return;
    }

    const origin = request.headers.origin;
    if (origin && !this.originPolicy.isAllowed(origin)) {
      response.status(403).json({
        statusCode: 403,
        message: 'Origin not allowed',
      });
      return;
    }

    next();
  }
}

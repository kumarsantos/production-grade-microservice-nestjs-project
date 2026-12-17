import type { NextFunction, Request, Response } from 'express';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { getRequestPath, setNoStoreHeaders } from '@app/common';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class NoStoreHeadersMiddleware implements NestMiddleware {
  use(request: Request, response: Response, next: NextFunction): void {
    const path = getRequestPath(request);
    const isAuthRoute = path === '/auth' || path.startsWith('/auth/');
    if (
      isAuthRoute ||
      path === '/events/my-events' ||
      !SAFE_METHODS.has(request.method)
    ) {
      setNoStoreHeaders(response);
    }
    next();
  }
}

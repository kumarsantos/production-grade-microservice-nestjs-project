import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginResourcePolicy: { policy: 'same-site' },
  frameguard: { action: 'deny' },
  referrerPolicy: { policy: 'no-referrer' },
  xPoweredBy: true,
  hsts: false,
});

export function securityHeaders(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (process.env.NODE_ENV === 'production') {
    response.setHeader(
      'Strict-Transport-Security',
      'max-age=15552000; includeSubDomains',
    );
  }
  response.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()',
  );
  helmetMiddleware(request, response, next);
}

export function setNoStoreHeaders(response: Response): void {
  response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  response.setHeader('Pragma', 'no-cache');
  response.setHeader('Expires', '0');
}

export function noStore(
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  setNoStoreHeaders(response);
  next();
}

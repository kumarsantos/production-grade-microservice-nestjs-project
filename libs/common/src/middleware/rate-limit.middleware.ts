import type { NextFunction, Request, Response } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimit({ windowMs, max }: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();
  let lastCleanup = Date.now();

  return function rateLimit(
    request: Request,
    response: Response,
    next: NextFunction,
  ): void {
    const now = Date.now();

    if (now - lastCleanup >= windowMs) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) {
          buckets.delete(key);
        }
      }
      lastCleanup = now;
    }

    const ip = request.ip ?? request.socket?.remoteAddress ?? 'unknown';
    const key = `${ip}:${request.method}:${request.originalUrl.split('?')[0]}`;
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > max) {
      response.setHeader(
        'Retry-After',
        String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))),
      );
      response.status(429).json({
        statusCode: 429,
        message: 'Too many requests. Please try again later.',
      });
      return;
    }

    next();
  };
}

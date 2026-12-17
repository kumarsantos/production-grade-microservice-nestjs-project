import { Injectable } from '@nestjs/common';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { GatewayConfig } from './gateway.config';

@Injectable()
export class OriginPolicy {
  constructor(private readonly config: GatewayConfig) {}

  isAllowed(origin: string): boolean {
    if (this.config.corsOrigins.length > 0) {
      return this.config.corsOrigins.includes(origin);
    }

    if (this.config.isProduction) {
      return false;
    }

    try {
      const parsed = new URL(origin);
      return (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      );
    } catch {
      return false;
    }
  }

  corsOptions(): CorsOptions {
    return {
      origin: (origin, callback) => {
        callback(null, !origin || this.isAllowed(origin));
      },
      credentials: true,
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    };
  }
}

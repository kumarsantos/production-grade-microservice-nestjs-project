import { Injectable } from '@nestjs/common';
import {
  type AuthRateLimitConfig,
  type TrustProxySetting,
  getAuthRateLimitConfig,
  getRequestBodyLimit,
  getTrustProxy,
  validateCookieConfig,
} from '@app/common';

@Injectable()
export class GatewayConfig {
  readonly isProduction: boolean;
  readonly corsOrigins: string[];
  readonly trustProxy: TrustProxySetting | undefined;
  readonly bodyLimit: string | number;
  readonly authRateLimits: AuthRateLimitConfig;

  constructor() {
    this.isProduction = process.env.NODE_ENV === 'production';
    this.corsOrigins = (process.env.CORS_ORIGIN ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    if (this.isProduction && this.corsOrigins.length === 0) {
      throw new Error('CORS_ORIGIN must be configured in production');
    }

    validateCookieConfig();

    this.trustProxy = getTrustProxy();
    this.bodyLimit = getRequestBodyLimit();
    this.authRateLimits = getAuthRateLimitConfig();
  }
}

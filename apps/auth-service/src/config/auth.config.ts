import { Injectable } from '@nestjs/common';
import {
  type AuthRateLimitConfig,
  type TrustProxySetting,
  SERVICES_PORT,
  getAuthRateLimitConfig,
  getJwtSecret,
  getRequestBodyLimit,
  getTrustProxy,
} from '@app/common';

@Injectable()
export class AuthConfig {
  readonly port: number | string;
  readonly jwtSecret: string;
  readonly trustProxy: TrustProxySetting | undefined;
  readonly bodyLimit: string | number;
  readonly authRateLimits: AuthRateLimitConfig;

  constructor() {
    this.port = process.env.PORT ?? SERVICES_PORT.AUTH_SERVICE;
    this.jwtSecret = getJwtSecret();
    this.trustProxy = getTrustProxy();
    this.bodyLimit = getRequestBodyLimit();
    this.authRateLimits = getAuthRateLimitConfig();
  }
}

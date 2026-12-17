import { Injectable } from '@nestjs/common';
import {
  type TrustProxySetting,
  SERVICES_PORT,
  getRequestBodyLimit,
  getTrustProxy,
} from '@app/common';

@Injectable()
export class TicketsConfig {
  readonly port: number | string;
  readonly trustProxy: TrustProxySetting | undefined;
  readonly bodyLimit: string | number;

  constructor() {
    this.port = process.env.PORT ?? SERVICES_PORT.TICKETS_SERVICE;
    this.trustProxy = getTrustProxy();
    this.bodyLimit = getRequestBodyLimit();
  }
}

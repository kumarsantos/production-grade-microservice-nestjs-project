import { SERVICES } from '@app/common';
import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return `API Gateway is running on PORT: ${SERVICES.API_GATEWAY}`;
  }
}

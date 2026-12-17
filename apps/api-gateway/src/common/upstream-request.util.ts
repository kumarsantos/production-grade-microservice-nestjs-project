import {
  HttpException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isAxiosError } from 'axios';
import type { AxiosResponse } from 'axios';
import { firstValueFrom, Observable } from 'rxjs';
import { getErrorDetails } from '@app/common';

export async function forwardUpstreamRequest<T>(
  request: Observable<AxiosResponse<T>>,
  logger: Logger,
  serviceName: string,
): Promise<T> {
  try {
    const response = await firstValueFrom(request);
    return response.data;
  } catch (error: unknown) {
    if (isAxiosError(error) && error.response) {
      throw new HttpException(
        error.response.data as string | Record<string, unknown>,
        error.response.status,
      );
    }

    const { message, stack } = getErrorDetails(error);
    logger.error(`${serviceName} HTTP client error: ${message}`, stack);
    throw new ServiceUnavailableException(
      `${serviceName} service is unavailable`,
    );
  }
}

import '@app/common/load-env';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import {
  SERVICES_PORT,
  getRequestBodyLimit,
  getTrustProxy,
  securityHeaders,
} from '@app/common';
import { EventServiceModule } from './event-service.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    EventServiceModule,
    { bodyParser: false },
  );

  const trustProxy = getTrustProxy();
  if (trustProxy !== undefined) {
    app.set('trust proxy', trustProxy);
  }

  const bodyLimit = getRequestBodyLimit();
  app.useBodyParser('json', { limit: bodyLimit });
  app.useBodyParser('urlencoded', { limit: bodyLimit, extended: true });

  app.use(securityHeaders);

  // Enable Validation of DTOS and others
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const port = process.env.PORT ?? SERVICES_PORT.EVENTS_SERVICE;
  await app.listen(port);
  Logger.log(`Event service is running on PORT: ${port}`);
}
void bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  new Logger('Bootstrap').error(
    `${'Event Service'} failed to start: ${message}`,
  );
  process.exit(1);
});

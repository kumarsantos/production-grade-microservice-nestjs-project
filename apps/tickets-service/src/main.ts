import '@app/common/load-env';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from '@nestjs/common';
import { securityHeaders } from '@app/common';
import { TicketsServiceModule } from './tickets-service.module';
import { TicketsConfig } from './config/tickets.config';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    TicketsServiceModule,
    { bodyParser: false },
  );

  const config = app.get(TicketsConfig);
  if (config.trustProxy !== undefined) {
    app.set('trust proxy', config.trustProxy);
  }

  app.use(securityHeaders);
  app.useBodyParser('json', { limit: config.bodyLimit });
  app.useBodyParser('urlencoded', { limit: config.bodyLimit, extended: true });

  await app.listen(config.port);
  Logger.log(`Tickets Service is running on PORT: ${config.port}`);
}
void bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  new Logger('Bootstrap').error(`Tickets Service failed to start: ${message}`);
  process.exit(1);
});

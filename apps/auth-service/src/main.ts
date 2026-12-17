import '@app/common/load-env';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from '@nestjs/common';
import { securityHeaders } from '@app/common';
import { AuthServiceModule } from './auth-service.module';
import { AuthConfig } from './config/auth.config';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AuthServiceModule,
    { bodyParser: false },
  );

  const config = app.get(AuthConfig);
  if (config.trustProxy !== undefined) {
    app.set('trust proxy', config.trustProxy);
  }

  app.use(securityHeaders);
  app.useBodyParser('json', { limit: config.bodyLimit });
  app.useBodyParser('urlencoded', { limit: config.bodyLimit, extended: true });

  await app.listen(config.port);
  Logger.log(`Auth Service is running on PORT: ${config.port}`);
}
void bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  new Logger('Bootstrap').error(`Auth Service failed to start: ${message}`);
  process.exit(1);
});

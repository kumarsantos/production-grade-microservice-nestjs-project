import '@app/common/load-env';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from '@nestjs/common';
import { SERVICES_PORT, securityHeaders } from '@app/common';
import { AppModule } from './app.module';
import { GatewayConfig } from './config/gateway.config';
import { OriginPolicy } from './config/origin-policy';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  const config = app.get(GatewayConfig);
  if (config.trustProxy !== undefined) {
    app.set('trust proxy', config.trustProxy);
  }

  app.use(securityHeaders);
  app.useBodyParser('json', { limit: config.bodyLimit });
  app.useBodyParser('urlencoded', { limit: config.bodyLimit, extended: true });
  app.enableCors(app.get(OriginPolicy).corsOptions());

  const port = process.env.PORT ?? SERVICES_PORT.API_GATEWAY;
  await app.listen(port);
  Logger.log(`API Gateway is running on PORT: ${port}`);
}
void bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  new Logger('Bootstrap').error(`API Gateway failed to start: ${message}`);
  process.exit(1);
});

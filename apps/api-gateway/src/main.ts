import '@app/common/load-env';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SERVICES_PORT } from '@app/common';
import { Logger, ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const corsOrigin = process.env.CORS_ORIGIN;
  app.enableCors({
    origin: corsOrigin
      ? corsOrigin.split(',').map((origin) => origin.trim())
      : true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const port = process.env.PORT ?? SERVICES_PORT.API_GATEWAY;
  await app.listen(port);
  Logger.log(`API Gateway is running on PORT: ${port}`);
}
void bootstrap();

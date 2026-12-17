import '@app/common/load-env';
import { NestFactory } from '@nestjs/core';
import { EventServiceModule } from './event-service.module';
import { Logger, ValidationPipe } from '@nestjs/common';
import { SERVICES_PORT } from '@app/common';

async function bootstrap() {
  const app = await NestFactory.create(EventServiceModule);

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
void bootstrap();

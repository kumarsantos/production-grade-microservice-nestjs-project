import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SERVICES_PORT } from '@app/common';
import { Logger, ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.listen(process.env.PORT ?? SERVICES_PORT.API_GATEWAY);
  Logger.log(`API Gateway is running on PORT: ${SERVICES_PORT.API_GATEWAY}`);
}
void bootstrap();

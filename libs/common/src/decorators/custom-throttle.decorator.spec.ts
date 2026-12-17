import 'reflect-metadata';
import { Controller, Get, INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { CustomThrottle } from './custom-throttle.decorator';
import { ThrottleModule } from '../modules/throttle/throttle.module';

@Controller()
class ThrottleTestController {
  @Get()
  @CustomThrottle({ limit: 2, ttl: 60_000 })
  getHello(): string {
    return 'ok';
  }
}

@Module({
  imports: [ThrottleModule],
  controllers: [ThrottleTestController],
})
class ThrottleTestModule {}

describe('CustomThrottle', () => {
  const originalTtl = process.env.THROTTLE_TTL_MS;
  const originalLimit = process.env.THROTTLE_LIMIT;

  beforeAll(() => {
    process.env.THROTTLE_TTL_MS = '60000';
    process.env.THROTTLE_LIMIT = '10';
  });

  afterAll(() => {
    if (originalTtl === undefined) {
      delete process.env.THROTTLE_TTL_MS;
    } else {
      process.env.THROTTLE_TTL_MS = originalTtl;
    }
    if (originalLimit === undefined) {
      delete process.env.THROTTLE_LIMIT;
    } else {
      process.env.THROTTLE_LIMIT = originalLimit;
    }
  });

  it('overrides the global limit for the decorated endpoint', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottleTestModule],
    }).compile();
    const app: INestApplication<App> = moduleRef.createNestApplication();
    await app.init();

    try {
      await request(app.getHttpServer()).get('/').expect(200);
      await request(app.getHttpServer()).get('/').expect(200);
      await request(app.getHttpServer()).get('/').expect(429);
    } finally {
      await app.close();
    }
  });
});

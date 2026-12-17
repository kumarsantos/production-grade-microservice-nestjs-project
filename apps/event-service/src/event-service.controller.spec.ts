import { Test, TestingModule } from '@nestjs/testing';
import { EventServiceController } from './event-service.controller';
import { EventServiceService } from './event-service.service';

describe('EventServiceController', () => {
  let eventServiceController: EventServiceController;

  const eventService = {
    createEvent: jest.fn(),
    findAll: jest.fn(),
    findMyEvents: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    publish: jest.fn(),
    cancel: jest.fn(),
  };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [EventServiceController],
      providers: [{ provide: EventServiceService, useValue: eventService }],
    }).compile();

    eventServiceController = app.get<EventServiceController>(
      EventServiceController,
    );
  });

  it('should be defined', () => {
    expect(eventServiceController).toBeDefined();
  });
});

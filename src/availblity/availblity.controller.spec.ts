import { Test, TestingModule } from '@nestjs/testing';
import { AvailblityController } from './availblity.controller.js';

describe('AvailblityController', () => {
  let controller: AvailblityController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AvailblityController],
    }).compile();

    controller = module.get<AvailblityController>(AvailblityController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});

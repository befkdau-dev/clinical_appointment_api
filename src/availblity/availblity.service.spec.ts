import { Test, TestingModule } from '@nestjs/testing';
import { AvailblityService } from './availblity.service.js';

describe('AvailblityService', () => {
  let service: AvailblityService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AvailblityService],
    }).compile();

    service = module.get<AvailblityService>(AvailblityService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});

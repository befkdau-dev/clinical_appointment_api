import { Module } from '@nestjs/common';
import { DoctorsModule } from '../doctors/doctors.module.js';
import { AvailabilityController } from './availblity.controller.js';
import { AvailabilityService } from './availblity.service.js';

@Module({
  imports: [DoctorsModule],
  controllers: [AvailabilityController],
  providers: [AvailabilityService],
})
export class AvailabilityModule {}

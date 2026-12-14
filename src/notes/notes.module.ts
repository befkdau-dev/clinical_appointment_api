import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module.js';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';

@Module({
  imports: [AppointmentsModule],
  controllers: [NotesController],
  providers: [NotesService],
})
export class NotesModule {}

import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService } from './auth/auth.service.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { AvailblityService } from './availblity/availblity.service.js';
import { AvailblityController } from './availblity/availblity.controller.js';
import { AvailblityModule } from './availblity/availblity.module.js';
import { AppointmentsController } from './appointments/appointments.controller.js';
import { AppointmentsService } from './appointments/appointments.service.js';
import { AppointmentsModule } from './appointments/appointments.module.js';
import { NotesController } from './notes/notes.controller.js';
import { NotesService } from './notes/notes.service.js';
import { NotesModule } from './notes/notes.module.js';
import { DoctorsController } from './doctors/doctors.controller.js';
import { DoctorsService } from './doctors/doctors.service.js';
import { DoctorsModule } from './doctors/doctors.module.js';
import { StatsModule } from './stats/stats.module.js';
import { CommonModule } from './common/common.module.js';
import { DocumentsController } from './documents/documents.controller.js';
import { DocumentsModule } from './documents/documents.module.js';
import { ModuleService } from './module/module.service.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { MailService } from './mail/mail.service.js';

@Module({
  imports: [AuthModule, UsersModule, AvailblityModule, AppointmentsModule, NotesModule, DoctorsModule, StatsModule, CommonModule, DocumentsModule, NotificationsModule],
  controllers: [AppController, AuthController, AvailblityController, AppointmentsController, NotesController, DoctorsController, DocumentsController],
  providers: [AppService, AuthService, AvailblityService, AppointmentsService, NotesService, DoctorsService, ModuleService, MailService],
})
export class AppModule {}

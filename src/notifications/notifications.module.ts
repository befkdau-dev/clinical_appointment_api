import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MailService } from '../mail/mail.service.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { NotificationsService } from './notifications.service.js';
import { ReminderService } from './reminder.service.js';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [NotificationsController],
  providers: [
    MailService,
    NotificationsGateway,
    NotificationsService,
    ReminderService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}

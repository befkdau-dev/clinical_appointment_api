import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Clock } from '../common/clock.js';
import { DataStore } from '../common/data-store.js';
import { AppointmentStatus } from '../common/enums.js';
import { describeTime } from '../common/time.js';
import { NotificationsService } from './notifications.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Every minute, reminds both people of confirmed appointments in the next 24 hours. */
@Injectable()
export class ReminderService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly store: DataStore,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => this.sendDue(), 60_000);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  sendDue() {
    const now = this.clock.now().getTime();
    let sent = 0;
    for (const a of this.store.appointments) {
      const startsIn = new Date(a.startsAt).getTime() - now;
      if (a.status !== AppointmentStatus.CONFIRMED || a.reminderSent) continue;
      if (startsIn <= 0 || startsIn > DAY_MS) continue;
      a.reminderSent = true;
      const doctor = this.store.doctors.find((d) => d.id === a.doctorId)!;
      const message = `Reminder: you have an appointment on ${describeTime(a.startsAt)}.`;
      for (const userId of [a.patientId, doctor.userId]) {
        this.notifications.notify(
          userId,
          'APPOINTMENT_REMINDER',
          'Appointment reminder',
          message,
          a.id,
        );
      }
      sent++;
    }
    return sent;
  }
}

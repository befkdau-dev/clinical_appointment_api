import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Clock } from '../common/clock.js';
import { DataStore } from '../common/data-store.js';
import { paginate, PaginationDto } from '../common/pagination.js';
import { MailService } from '../mail/mail.service.js';
import { Notification, NotificationType } from './notification.model.js';
import { NotificationsGateway } from './notifications.gateway.js';

const KEEP_PER_USER = 100;

/** The one place that tells a user something: saved in the app, pushed live and emailed. */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly store: DataStore,
    private readonly gateway: NotificationsGateway,
    private readonly mail: MailService,
    private readonly clock: Clock,
  ) {}

  notify(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    appointmentId: string | null = null,
  ) {
    const user = this.store.users.find((u) => u.id === userId && u.isActive);
    if (!user) return;
    const item: Notification = {
      id: randomUUID(),
      userId,
      type,
      title,
      message,
      appointmentId,
      read: false,
      createdAt: this.clock.now(),
    };
    this.store.notifications.push(item);
    const mine = this.store.notifications.filter((n) => n.userId === userId);
    if (mine.length > KEEP_PER_USER) {
      this.store.notifications.splice(
        this.store.notifications.indexOf(mine[0]),
        1,
      );
    }
    this.gateway.toUser(userId, 'notification', item);
    // Not awaited: a slow mail server must not slow down the request.
    void this.mail.send(
      user.email,
      title,
      `Hello ${user.firstName},\n\n${message}`,
    );
  }

  /** Email only, for account messages that do not belong in the in-app list. */
  email(to: string, subject: string, text: string) {
    void this.mail.send(to, subject, text);
  }

  slotsChanged(doctorId: string) {
    this.gateway.toDoctorWatchers(doctorId);
  }

  disconnect(userId: string) {
    this.gateway.disconnect(userId);
  }

  list(userId: string, query: PaginationDto, unreadOnly: boolean) {
    const items = this.store.notifications
      .filter((n) => n.userId === userId && (!unreadOnly || !n.read))
      .reverse(); // newest first
    return paginate(items, query, (n) => n);
  }

  unreadCount(userId: string) {
    return {
      unread: this.store.notifications.filter(
        (n) => n.userId === userId && !n.read,
      ).length,
    };
  }

  markRead(userId: string, id: string) {
    const item = this.store.notifications.find(
      (n) => n.id === id && n.userId === userId,
    );
    if (!item) throw new NotFoundException('Notification not found');
    item.read = true;
    return item;
  }

  markAllRead(userId: string) {
    for (const n of this.store.notifications)
      if (n.userId === userId) n.read = true;
    return { unread: 0 };
  }
}

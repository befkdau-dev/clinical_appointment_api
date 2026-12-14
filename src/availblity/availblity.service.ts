import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Clock } from '../common/clock.js';
import { DataStore } from '../common/data-store.js';
import { ACTIVE_STATUSES } from '../common/enums.js';
import { toMinutes } from '../common/time.js';
import { DoctorsService } from '../doctors/doctors.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AvailabilitySlot } from './availability-slot.model.js';
import { SlotDto } from './availablity.dto.js';
import { isWithinHours, overlaps } from './slot-rules.js';

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly store: DataStore,
    private readonly doctors: DoctorsService,
    private readonly clock: Clock,
    private readonly notifications: NotificationsService,
  ) {}

  list(userId: string) {
    const doctorId = this.doctors.getByUserId(userId).id;
    return this.slotsOf(doctorId).sort(
      (a, b) =>
        a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime),
    );
  }

  create(userId: string, dto: SlotDto) {
    const doctorId = this.doctors.getByUserId(userId).id;
    this.assertValid(dto, this.slotsOf(doctorId));
    const slot: AvailabilitySlot = { id: randomUUID(), doctorId, ...dto };
    this.store.slots.push(slot);
    this.notifications.slotsChanged(doctorId);
    return slot;
  }

  update(userId: string, slotId: string, dto: SlotDto) {
    const doctorId = this.doctors.getByUserId(userId).id;
    const existing = this.slotsOf(doctorId);
    const slot = this.own(existing, slotId);
    const others = existing.filter((s) => s.id !== slotId);
    this.assertValid(dto, others);
    this.assertNoStrandedBookings(doctorId, slot, [...others, dto]);
    Object.assign(slot, dto);
    this.notifications.slotsChanged(doctorId);
    return slot;
  }

  remove(userId: string, slotId: string) {
    const doctorId = this.doctors.getByUserId(userId).id;
    const existing = this.slotsOf(doctorId);
    const slot = this.own(existing, slotId);
    this.assertNoStrandedBookings(
      doctorId,
      slot,
      existing.filter((s) => s.id !== slotId),
    );
    this.store.slots = this.store.slots.filter((s) => s.id !== slotId);
    this.notifications.slotsChanged(doctorId);
    return { id: slotId, deleted: true };
  }

  private slotsOf(doctorId: string) {
    return this.store.slots.filter((s) => s.doctorId === doctorId);
  }

  /** A slot belonging to another doctor is reported as not found. */
  private own(slots: AvailabilitySlot[], id: string) {
    const slot = slots.find((s) => s.id === id);
    if (!slot) throw new NotFoundException('Availability slot not found');
    return slot;
  }

  private assertValid(dto: SlotDto, others: AvailabilitySlot[]) {
    if (toMinutes(dto.startTime) >= toMinutes(dto.endTime)) {
      throw new BadRequestException('startTime must be before endTime');
    }
    if (others.some((o) => overlaps(o, dto))) {
      throw new ConflictException(
        'This slot overlaps an existing availability slot',
      );
    }
  }

  /** Refuse changes that would leave a booked appointment outside working hours. */
  private assertNoStrandedBookings(
    doctorId: string,
    old: AvailabilitySlot,
    remaining: SlotDto[],
  ) {
    const now = this.clock.now().toISOString();
    const stranded = this.store.appointments.some((a) => {
      if (
        a.doctorId !== doctorId ||
        a.startsAt <= now ||
        !ACTIVE_STATUSES.includes(a.status)
      ) {
        return false;
      }
      const at = new Date(a.startsAt);
      return isWithinHours([old], at) && !isWithinHours(remaining, at);
    });
    if (stranded) {
      throw new ConflictException(
        'There are upcoming appointments in this slot. Cancel them first.',
      );
    }
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { isOnGrid, isWithinHours } from '../availblity/slot-rules.js';
import { Clock } from '../common/clock.js';
import { DataStore } from '../common/data-store.js';
import { AuthUser } from '../common/decorators.js';
import {
  ACTIVE_STATUSES,
  AppointmentStatus as Status,
  Role,
} from '../common/enums.js';
import { paginate } from '../common/pagination.js';
import { addDays, describeTime, fromClinicTime } from '../common/time.js';
import { DoctorsService } from '../doctors/doctors.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { toPersonView } from '../users/user.model.js';
import { AppointmentModel } from './appointment.model.js';
import { BookDto, ListAppointmentsDto } from './appointment.dto.js';

export type Action = 'confirm' | 'complete' | 'cancel';

/** The status state machine: which statuses each action may start from. */
export const TRANSITIONS: Record<Action, { from: Status[]; to: Status }> = {
  confirm: { from: [Status.PENDING], to: Status.CONFIRMED },
  complete: { from: [Status.CONFIRMED], to: Status.COMPLETED },
  cancel: { from: [Status.PENDING, Status.CONFIRMED], to: Status.CANCELLED },
};

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly store: DataStore,
    private readonly doctors: DoctorsService,
    private readonly clock: Clock,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Deliberately not "async": Node runs this from start to finish without
   * handling another request, so two people cannot both take the same time.
   */
  book(patientId: string, dto: BookDto) {
    const startsAt = new Date(dto.startsAt);
    if (startsAt <= this.clock.now()) {
      throw new BadRequestException(
        'Appointments cannot be booked in the past',
      );
    }
    if (!isOnGrid(startsAt)) {
      throw new BadRequestException(
        'Appointments start on the hour or half hour',
      );
    }
    this.doctors.getActive(dto.doctorId);
    const windows = this.store.slots.filter((s) => s.doctorId === dto.doctorId);
    if (!isWithinHours(windows, startsAt)) {
      throw new BadRequestException(
        "That time is outside the doctor's working hours",
      );
    }
    const taken = this.store.appointments.some(
      (a) =>
        a.startsAt === startsAt.toISOString() &&
        ACTIVE_STATUSES.includes(a.status) &&
        (a.doctorId === dto.doctorId || a.patientId === patientId),
    );
    if (taken)
      throw new ConflictException(
        'That time is already booked (by this doctor or by you)',
      );

    const appointment: AppointmentModel = {
      id: randomUUID(),
      patientId,
      doctorId: dto.doctorId,
      startsAt: startsAt.toISOString(),
      status: Status.PENDING,
      reason: dto.reason ?? null,
      createdAt: this.clock.now(),
      reminderSent: false,
    };
    this.store.appointments.push(appointment);
    const when = describeTime(appointment.startsAt);
    this.notifications.notify(
      patientId,
      'APPOINTMENT_BOOKED',
      'Appointment requested',
      `Your appointment on ${when} is waiting for the doctor to confirm.`,
      appointment.id,
    );
    this.notifications.notify(
      this.doctorUserId(dto.doctorId),
      'APPOINTMENT_BOOKED',
      'New appointment request',
      `A patient requested an appointment on ${when}.`,
      appointment.id,
    );
    this.notifications.slotsChanged(dto.doctorId);
    return this.toView(appointment);
  }

  list(user: AuthUser, query: ListAppointmentsDto) {
    const from = query.from && fromClinicTime(query.from, 0).toISOString();
    const to =
      query.to && fromClinicTime(addDays(query.to, 1), 0).toISOString();
    const isAdmin = user.role === Role.ADMIN;
    const matches = this.store.appointments.filter(
      (a) =>
        // Ownership is enforced here, not by trusting query parameters.
        this.canSee(user, a) &&
        (!isAdmin || !query.doctorId || a.doctorId === query.doctorId) &&
        (!isAdmin || !query.patientId || a.patientId === query.patientId) &&
        (!query.status || a.status === query.status) &&
        (!from || a.startsAt >= from) &&
        (!to || a.startsAt < to),
    );
    matches.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    return paginate(matches, query, (a) => this.toView(a));
  }

  view(user: AuthUser, id: string) {
    return this.toView(this.findVisible(user, id));
  }

  transition(user: AuthUser, id: string, action: Action) {
    const appointment = this.findVisible(user, id);
    const { from, to } = TRANSITIONS[action];
    const started = new Date(appointment.startsAt) <= this.clock.now();

    if (action === 'complete' && !started) {
      throw new BadRequestException(
        'An appointment cannot be completed before it starts',
      );
    }
    if (action === 'confirm' && started) {
      throw new BadRequestException('A past appointment cannot be confirmed');
    }
    if (action === 'cancel' && user.role === Role.PATIENT && started) {
      throw new BadRequestException(
        'Only upcoming appointments can be cancelled',
      );
    }
    if (!from.includes(appointment.status)) {
      throw new ConflictException(
        `Cannot ${action} an appointment that is ${appointment.status}`,
      );
    }
    appointment.status = to;
    this.announce(user, appointment);
    return this.toView(appointment);
  }

  /** Tells the other person (never the one who acted) about a status change. */
  private announce(actor: AuthUser, a: AppointmentModel) {
    const when = describeTime(a.startsAt);
    const doctorUserId = this.doctorUserId(a.doctorId);
    const other = actor.id === a.patientId ? doctorUserId : a.patientId;
    const word = a.status.toLowerCase();
    this.notifications.notify(
      other,
      `APPOINTMENT_${a.status as Exclude<Status, Status.PENDING>}`,
      `Appointment ${word}`,
      `The appointment on ${when} was ${word}.`,
      a.id,
    );
    if (a.status === Status.CANCELLED)
      this.notifications.slotsChanged(a.doctorId);
  }

  private doctorUserId(doctorId: string) {
    return this.store.doctors.find((d) => d.id === doctorId)!.userId;
  }

  /** Returns 404 (not 403) for other people's appointments, so ids cannot be probed. */
  findVisible(user: AuthUser, id: string) {
    const appointment = this.store.appointments.find((a) => a.id === id);
    if (!appointment || !this.canSee(user, appointment)) {
      throw new NotFoundException('Appointment not found');
    }
    return appointment;
  }

  /** Patients see their own, doctors their schedule, admins everything. */
  private canSee(user: AuthUser, a: AppointmentModel) {
    if (user.role === Role.ADMIN) return true;
    if (user.role === Role.PATIENT) return a.patientId === user.id;
    return this.store.doctors.some(
      (d) => d.id === a.doctorId && d.userId === user.id,
    );
  }

  /** Adds patient and doctor names. Deleted accounts are included so history stays readable. */
  private toView(a: AppointmentModel) {
    const patient = this.store.users.find((u) => u.id === a.patientId)!;
    const profile = this.store.doctors.find((d) => d.id === a.doctorId)!;
    const doctorUser = this.store.users.find((u) => u.id === profile.userId)!;
    return {
      id: a.id,
      startsAt: a.startsAt,
      status: a.status,
      reason: a.reason,
      patient: toPersonView(patient),
      doctor: {
        ...toPersonView(doctorUser),
        id: profile.id,
        specialty: profile.specialty,
      },
    };
  }

  /** Used by the statistics module. */
  countByStatus(status: Status) {
    return this.store.appointments.filter((a) => a.status === status).length;
  }

  countUpcoming() {
    const now = this.clock.now().toISOString();
    return this.store.appointments.filter(
      (a) => a.startsAt > now && ACTIVE_STATUSES.includes(a.status),
    ).length;
  }
}

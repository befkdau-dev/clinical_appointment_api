import { Injectable, NotFoundException } from '@nestjs/common';
import { freeTimes } from '../availblity/slot-rules.js';
import { Clock } from '../common/clock.js';
import { DataStore } from '../common/data-store.js';
import { ACTIVE_STATUSES } from '../common/enums.js';
import { paginate } from '../common/pagination.js';
import { UpdateDoctorProfileDto } from '../users/user.dto.js';
import { User } from '../users/user.model.js';
import { DoctorProfile, toDoctorView } from './doctor-profile.model.js';
import { ListDoctorsDto } from './doctors.dto.js';

/** A profile together with the account it belongs to. */
type Doctor = { profile: DoctorProfile; user: User };

const view = ({ profile, user }: Doctor) => toDoctorView(profile, user);

@Injectable()
export class DoctorsService {
  constructor(
    private readonly store: DataStore,
    private readonly clock: Clock,
  ) {}

  /** Every doctor whose account has not been deleted. */
  private all(): Doctor[] {
    return this.store.doctors.flatMap((profile) => {
      const user = this.store.users.find(
        (u) => u.id === profile.userId && !u.deletedAt,
      );
      return user ? [{ profile, user }] : [];
    });
  }

  list(query: ListDoctorsDto) {
    const specialty = query.specialty?.trim().toLowerCase();
    const name = query.name?.trim().toLowerCase();
    const matches = this.all().filter(
      ({ profile, user }) =>
        user.isActive &&
        (!specialty || profile.specialty.toLowerCase() === specialty) &&
        (!name ||
          `${user.firstName} ${user.lastName}`.toLowerCase().includes(name)),
    );
    matches.sort(
      (a, b) =>
        a.user.lastName.localeCompare(b.user.lastName) ||
        a.user.firstName.localeCompare(b.user.firstName),
    );
    return paginate(matches, query, view);
  }

  /** An active doctor, or 404. */
  getActive(id: string) {
    const doctor = this.all().find(
      (d) => d.profile.id === id && d.user.isActive,
    );
    if (!doctor) throw new NotFoundException('Doctor not found');
    return doctor.profile;
  }

  getByUserId(userId: string) {
    const doctor = this.all().find((d) => d.user.id === userId);
    if (!doctor) throw new NotFoundException('Doctor profile not found');
    return doctor.profile;
  }

  myProfile(userId: string) {
    return this.toView(this.getByUserId(userId).id);
  }

  viewWithTimes(id: string, days: number) {
    this.getActive(id);
    return { ...this.toView(id), upcomingTimes: this.upcomingTimes(id, days) };
  }

  private toView(id: string) {
    const doctor = this.all().find((d) => d.profile.id === id);
    if (!doctor) throw new NotFoundException('Doctor not found');
    return view(doctor);
  }

  private upcomingTimes(doctorId: string, days: number) {
    const booked = this.store.appointments
      .filter(
        (a) => a.doctorId === doctorId && ACTIVE_STATUSES.includes(a.status),
      )
      .map((a) => a.startsAt);
    const slots = this.store.slots.filter((s) => s.doctorId === doctorId);
    return freeTimes(slots, new Set(booked), this.clock.now(), days);
  }

  update(id: string, dto: UpdateDoctorProfileDto) {
    this.toView(id); // 404 if missing or deleted
    const profile = this.store.doctors.find((d) => d.id === id)!;
    // Copy only supplied, non-null fields.
    for (const [key, value] of Object.entries(dto)) {
      if (value != null) Object.assign(profile, { [key]: value });
    }
    return this.toView(id);
  }
}

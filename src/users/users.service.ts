import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { Clock } from '../common/clock.js';
import { DataStore } from '../common/data-store.js';
import { ACTIVE_STATUSES, AppointmentStatus, Role } from '../common/enums.js';
import { IMAGES, MB, readUpload, sendFile } from '../common/files.js';
import { paginate } from '../common/pagination.js';
import { describeTime } from '../common/time.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { toUserView, User } from './user.model.js';
import {
  CreateDoctorDto,
  ListUsersDto,
  NewAccountDto,
  UpdateMeDto,
} from './user.dto.js';

export const MAX_PHOTO_BYTES = 2 * MB;

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly store: DataStore,
    private readonly clock: Clock,
    private readonly notifications: NotificationsService,
  ) {}

  /** Creates the first administrator from the environment, if configured. */
  async onModuleInit() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) return;
    if (this.findByEmail(email)) return;
    if (password.length < 12) {
      throw new Error('ADMIN_PASSWORD must be at least 12 characters');
    }
    await this.create(
      { email, password, firstName: 'System', lastName: 'Admin' },
      Role.ADMIN,
    );
    this.logger.log(`Created administrator ${email}`);
  }

  async create(dto: NewAccountDto, role: Role): Promise<User> {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    // No "await" between the check and the push, so two requests cannot both pass.
    if (this.findByEmail(dto.email)) {
      throw new ConflictException('An account with this email already exists');
    }
    const user: User = {
      id: randomUUID(),
      email: dto.email,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone ?? null,
      role,
      isActive: true,
      createdAt: this.clock.now(),
      deletedAt: null,
      tokenVersion: 0,
      photo: null,
    };
    this.store.users.push(user);
    if (role !== Role.ADMIN) {
      this.notifications.email(
        user.email,
        'Welcome to the clinic',
        `Hello ${user.firstName},\n\nYour ${role.toLowerCase()} account is ready.`,
      );
    }
    return user;
  }

  async createDoctor(dto: CreateDoctorDto) {
    const user = await this.create(dto, Role.DOCTOR);
    const doctorId = randomUUID();
    this.store.doctors.push({
      id: doctorId,
      userId: user.id,
      specialty: dto.specialty,
      biography: dto.biography,
      yearsOfExperience: dto.yearsOfExperience,
      consultationFee: dto.consultationFee,
    });
    return { ...toUserView(user), doctorId };
  }

  findByEmail(email: string) {
    return this.store.users.find((u) => u.email === email);
  }

  findActive(id: string) {
    return this.store.users.find((u) => u.id === id && u.isActive);
  }

  /** Any account that has not been deleted. */
  findOne(id: string) {
    const user = this.store.users.find((u) => u.id === id && !u.deletedAt);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  updateMe(id: string, dto: UpdateMeDto) {
    const user = this.findOne(id);
    if (dto.firstName != null) user.firstName = dto.firstName;
    if (dto.lastName != null) user.lastName = dto.lastName;
    if (dto.phone !== undefined) user.phone = dto.phone;
    return toUserView(user);
  }

  list(query: ListUsersDto) {
    const term = query.search?.toLowerCase();
    const matches = this.store.users.filter(
      (u) =>
        !u.deletedAt &&
        (!query.role || u.role === query.role) &&
        (!query.isActive || u.isActive === (query.isActive === 'true')) &&
        (!term ||
          u.email.includes(term) ||
          `${u.firstName} ${u.lastName}`.toLowerCase().includes(term)),
    );
    matches.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()); // newest first
    return paginate(matches, query, toUserView);
  }

  setActive(adminId: string, id: string, isActive: boolean) {
    if (adminId === id)
      throw new BadRequestException('You cannot change your own status');
    const user = this.findOne(id);
    user.isActive = isActive;
    if (!isActive) this.revokeAccess(id);
    return toUserView(user);
  }

  /** Soft delete: the account disappears but medical history is retained. */
  remove(adminId: string, id: string) {
    if (adminId === id)
      throw new BadRequestException('You cannot delete your own account');
    const user = this.findOne(id);
    user.isActive = false;
    this.revokeAccess(id);
    user.deletedAt = this.clock.now();
    user.email = `deleted-${id}-${user.email}`; // frees the address for a new registration
    return { id, deleted: true };
  }

  /** Signs the user out everywhere, including open WebSocket connections. */
  endSessions(userId: string) {
    for (const [tokenId, owner] of this.store.refreshTokens) {
      if (owner === userId) this.store.refreshTokens.delete(tokenId);
    }
    const user = this.store.users.find((u) => u.id === userId);
    if (user) user.tokenVersion++;
    this.notifications.disconnect(userId);
  }

  async setPassword(user: User, password: string) {
    user.passwordHash = await bcrypt.hash(password, 12);
    this.endSessions(user.id);
    this.store.loginFailures.delete(user.email);
    this.notifications.email(
      user.email,
      'Your password was changed',
      `Hello ${user.firstName},\n\nYour password was just changed. If this was not you, contact the clinic.`,
    );
  }

  async changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = this.findOne(id);
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.setPassword(user, newPassword);
    return { changed: true };
  }

  setPhoto(id: string, file?: Express.Multer.File) {
    const user = this.findOne(id);
    user.photo = readUpload(file, {
      allowed: IMAGES,
      maxBytes: MAX_PHOTO_BYTES,
    });
    return toUserView(user);
  }

  removePhoto(id: string) {
    const user = this.findOne(id);
    user.photo = null;
    return toUserView(user);
  }

  /** Doctors' photos are for everyone signed in; others only for people who need them. */
  photo(viewer: { id: string; role: Role }, id: string) {
    const user = this.store.users.find((u) => u.id === id && !u.deletedAt);
    const allowed =
      user &&
      (user.role === Role.DOCTOR ||
        viewer.role === Role.ADMIN ||
        viewer.id === id ||
        this.sharesAppointment(viewer.id, id));
    if (!allowed || !user.photo) throw new NotFoundException('Photo not found');
    return sendFile(user.photo, 'inline');
  }

  private sharesAppointment(doctorUserId: string, patientId: string) {
    const profile = this.store.doctors.find((d) => d.userId === doctorUserId);
    return this.store.appointments.some(
      (a) => a.patientId === patientId && a.doctorId === profile?.id,
    );
  }

  /** Ends sessions and frees every future booking involving this user. */
  private revokeAccess(userId: string) {
    this.endSessions(userId);
    const profile = this.store.doctors.find((d) => d.userId === userId);
    const now = this.clock.now().toISOString();
    for (const a of this.store.appointments) {
      const involved = a.patientId === userId || a.doctorId === profile?.id;
      if (involved && a.startsAt > now && ACTIVE_STATUSES.includes(a.status)) {
        a.status = AppointmentStatus.CANCELLED;
        const doctor = this.store.doctors.find((d) => d.id === a.doctorId)!;
        const other = a.patientId === userId ? doctor.userId : a.patientId;
        this.notifications.notify(
          other,
          'APPOINTMENT_CANCELLED',
          'Appointment cancelled',
          `The appointment on ${describeTime(a.startsAt)} was cancelled by the clinic.`,
          a.id,
        );
        this.notifications.slotsChanged(a.doctorId);
      }
    }
  }
}

import { Injectable } from '@nestjs/common';
import { AppointmentModel } from '../appointments/appointment.model.js';
import { AvailabilitySlot } from '../availblity/availability-slot.model.js';
import { DoctorProfile } from '../doctors/doctor-profile.model.js';
import { PatientDocument } from '../documents/document.model.js';
import { MedicalNote } from '../notes/medical-note.model.js';
import { Notification } from '../notifications/notification.model.js';
import { User } from '../users/user.model.js';

@Injectable()
export class DataStore {
  users: User[] = [];
  doctors: DoctorProfile[] = [];
  slots: AvailabilitySlot[] = [];
  appointments: AppointmentModel[] = [];
  notes: MedicalNote[] = [];
  documents: PatientDocument[] = [];
  notifications: Notification[] = [];
  /** Live refresh tokens: token id -> user id. */
  refreshTokens = new Map<string, string>();
  /** Password reset tokens, stored hashed: hash -> owner and expiry. */
  resetTokens = new Map<string, { userId: string; expiresAt: number }>();
  /** Failed logins by email. */
  loginFailures = new Map<string, { count: number; lockedUntil: number }>();
}

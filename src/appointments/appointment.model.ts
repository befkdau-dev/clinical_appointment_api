import { AppointmentStatus } from '../common/enums.js';
export interface AppointmentModel {
  id: string;
  patientId: string;
  doctorId: string;
  /** UTC ISO 8601 text, which sorts and compares chronologically. */
  startsAt: string;
  status: AppointmentStatus;
  reason: string | null;
  createdAt: Date;
  reminderSent: boolean;
}

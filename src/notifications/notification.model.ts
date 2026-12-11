export type NotificationType =
  | 'APPOINTMENT_BOOKED'
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_CANCELLED'
  | 'APPOINTMENT_COMPLETED'
  | 'APPOINTMENT_REMINDER'
  | 'NOTE_ADDED'
  | 'DOCUMENT_UPLOADED';

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  appointmentId: string | null;
  read: boolean;
  createdAt: Date;
}

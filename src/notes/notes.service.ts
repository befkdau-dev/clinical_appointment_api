import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { Clock } from '../common/clock.js';
import { DataStore } from '../common/data-store.js';
import { AuthUser } from '../common/decorators.js';
import { AppointmentStatus, Role } from '../common/enums.js';
import { DOCUMENTS, MB, readUpload, sendFile } from '../common/files.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { MedicalNote, toNoteView } from './medical-note.model.js';

export const MAX_ATTACHMENT_BYTES = 5 * MB;

@Injectable()
export class NotesService {
  constructor(
    private readonly store: DataStore,
    private readonly appointments: AppointmentsService,
    private readonly clock: Clock,
    private readonly notifications: NotificationsService,
  ) {}

  create(user: AuthUser, appointmentId: string, content: string) {
    const appointment = this.appointments.findVisible(user, appointmentId);
    if (appointment.status !== AppointmentStatus.COMPLETED) {
      throw new BadRequestException(
        'Notes can only be added to completed appointments',
      );
    }
    const note: MedicalNote = {
      id: randomUUID(),
      appointmentId,
      content,
      attachment: null,
      createdAt: this.clock.now(),
    };
    this.store.notes.push(note);
    // No medical details in the message: email is not a private channel.
    this.notifications.notify(
      appointment.patientId,
      'NOTE_ADDED',
      'New medical note',
      'Your doctor added a note to your appointment. Sign in to read it.',
      appointmentId,
    );
    return toNoteView(note);
  }

  list(user: AuthUser, appointmentId: string) {
    this.appointments.findVisible(user, appointmentId);
    return this.store.notes
      .filter((n) => n.appointmentId === appointmentId)
      .map(toNoteView);
  }

  /** The file is kept in memory with its note. A second upload replaces the first. */
  attach(user: AuthUser, noteId: string, file?: Express.Multer.File) {
    const note = this.findVisible(user, noteId);
    note.attachment = readUpload(file, {
      allowed: DOCUMENTS,
      maxBytes: MAX_ATTACHMENT_BYTES,
    });
    return toNoteView(note);
  }

  download(user: AuthUser, noteId: string) {
    const { attachment } = this.findVisible(user, noteId);
    if (!attachment) throw new NotFoundException('Attachment not found');
    return sendFile(attachment);
  }

  /** Access follows the appointment: its patient and its doctor. */
  private findVisible(user: AuthUser, noteId: string) {
    const note = this.store.notes.find((n) => n.id === noteId);
    if (!note || user.role === Role.ADMIN)
      throw new NotFoundException('Note not found');
    this.appointments.findVisible(user, note.appointmentId);
    return note;
  }
}

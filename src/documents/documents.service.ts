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
import { ACTIVE_STATUSES } from '../common/enums.js';
import { DOCUMENTS, MB, readUpload, sendFile } from '../common/files.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PatientDocument, toDocumentView } from './document.model.js';

export const MAX_DOCUMENT_BYTES = 5 * MB;
const MAX_PER_APPOINTMENT = 3;

@Injectable()
export class DocumentsService {
  constructor(
    private readonly store: DataStore,
    private readonly appointments: AppointmentsService,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  upload(user: AuthUser, appointmentId: string, file?: Express.Multer.File) {
    const appointment = this.requireOpen(user, appointmentId);
    const count = this.store.documents.filter(
      (d) => d.appointmentId === appointmentId,
    ).length;
    if (count >= MAX_PER_APPOINTMENT) {
      throw new BadRequestException(
        `At most ${MAX_PER_APPOINTMENT} documents per appointment`,
      );
    }
    const document: PatientDocument = {
      id: randomUUID(),
      appointmentId,
      file: readUpload(file, {
        allowed: DOCUMENTS,
        maxBytes: MAX_DOCUMENT_BYTES,
      }),
      createdAt: this.clock.now(),
    };
    this.store.documents.push(document);
    const doctor = this.store.doctors.find(
      (d) => d.id === appointment.doctorId,
    )!;
    this.notifications.notify(
      doctor.userId,
      'DOCUMENT_UPLOADED',
      'New patient document',
      'A patient added a document to an upcoming appointment. Sign in to view it.',
      appointmentId,
    );
    return toDocumentView(document);
  }

  list(user: AuthUser, appointmentId: string) {
    this.appointments.findVisible(user, appointmentId);
    return this.store.documents
      .filter((d) => d.appointmentId === appointmentId)
      .map(toDocumentView);
  }

  download(user: AuthUser, id: string) {
    return sendFile(this.find(user, id).file);
  }

  remove(user: AuthUser, id: string) {
    const document = this.find(user, id);
    this.requireOpen(user, document.appointmentId);
    this.store.documents = this.store.documents.filter((d) => d.id !== id);
    return { id, deleted: true };
  }

  /** Only the appointment's patient and doctor can reach a document. */
  private find(user: AuthUser, id: string) {
    const document = this.store.documents.find((d) => d.id === id);
    if (!document) throw new NotFoundException('Document not found');
    this.appointments.findVisible(user, document.appointmentId);
    return document;
  }

  /** Documents can change only while the visit is still ahead. */
  private requireOpen(user: AuthUser, appointmentId: string) {
    const appointment = this.appointments.findVisible(user, appointmentId);
    if (!ACTIVE_STATUSES.includes(appointment.status)) {
      throw new BadRequestException(
        'Documents cannot be changed on a closed appointment',
      );
    }
    return appointment;
  }
}

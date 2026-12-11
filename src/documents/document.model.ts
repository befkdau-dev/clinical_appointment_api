import { fileInfo, StoredFile } from '../common/files.js';

export interface PatientDocument {
  id: string;
  appointmentId: string;
  file: StoredFile;
  createdAt: Date;
}

export const toDocumentView = (d: PatientDocument) => ({
  id: d.id,
  appointmentId: d.appointmentId,
  createdAt: d.createdAt,
  ...fileInfo(d.file),
});

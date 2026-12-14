import { fileInfo, StoredFile } from '../common/files.js';

export interface MedicalNote {
  id: string;
  appointmentId: string;
  content: string;
  attachment: StoredFile | null;
  createdAt: Date;
}

export const toNoteView = (n: MedicalNote) => ({
  id: n.id,
  appointmentId: n.appointmentId,
  content: n.content,
  createdAt: n.createdAt,
  attachment: n.attachment ? fileInfo(n.attachment) : null,
});

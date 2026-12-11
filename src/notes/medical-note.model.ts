export interface Attachment {
  name: string;
  mimeType: string;
  size: number;
  content: Buffer;
}

export interface MedicalNote {
  id: string;
  appointmentId: string;
  content: string;
  attachment: Attachment | null;
  createdAt: Date;
}

export const toNoteView = (n: MedicalNote) => ({
  id: n.id,
  appointmentId: n.appointmentId,
  content: n.content,
  createdAt: n.createdAt,
  attachment: n.attachment
    ? {
        name: n.attachment.name,
        mimeType: n.attachment.mimeType,
        size: n.attachment.size,
      }
    : null,
});

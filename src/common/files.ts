import { BadRequestException, StreamableFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
export const MB = 1024 * 1024;

export interface StoredFile {
  name: string;
  mimeType: string;
  size: number;
  content: Buffer;
}

const SIGNATURES = [
  { mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  {
    mime: 'image/png',
    bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  { mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
];

export const IMAGES = ['image/png', 'image/jpeg'];
export const DOCUMENTS = ['application/pdf', ...IMAGES];

export const uploadOne = (maxBytes: number) =>
  FileInterceptor('file', {
    limits: { fileSize: maxBytes, files: 1, fields: 0, parts: 2 },
  });

export const FILE_BODY = {
  schema: {
    type: 'object',
    properties: { file: { type: 'string', format: 'binary' } },
  },
};
export function readUpload(
  file: Express.Multer.File | undefined,
  rules: { allowed: string[]; maxBytes: number },
): StoredFile {
  if (!file?.buffer?.length)
    throw new BadRequestException('A non-empty "file" field is required');
  if (file.size > rules.maxBytes) {
    throw new BadRequestException(`File exceeds ${rules.maxBytes / MB} MB`);
  }
  const match = SIGNATURES.find((s) =>
    s.bytes.every((byte, i) => file.buffer[i] === byte),
  );
  if (!match || !rules.allowed.includes(match.mime)) {
    throw new BadRequestException(
      `Allowed file types: ${rules.allowed.join(', ')}`,
    );
  }
  return {
    name: file.originalname.replace(/[^\w.\- ]/g, '_').slice(-100),
    mimeType: match.mime,
    size: file.size,
    content: file.buffer,
  };
}
export const sendFile = (
  f: StoredFile,
  disposition: 'attachment' | 'inline' = 'attachment',
) =>
  new StreamableFile(f.content, {
    type: f.mimeType,
    disposition: `${disposition}; filename="${f.name}"`,
    length: f.size,
  });
export const fileInfo = ({ name, mimeType, size }: StoredFile) => ({
  name,
  mimeType,
  size,
});

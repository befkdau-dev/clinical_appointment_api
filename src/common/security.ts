import { createHash } from 'crypto';

export const allowedOrigins = () =>
  (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

export const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

export const MAX_LOGIN_FAILURES = 5;
export const LOCK_MINUTES = 15;
export const RESET_MINUTES = 30;

export const SLOT_MINUTES = 30;
const DAY_MS = 86_400_000;

export const clinicOffset = () => process.env.CLINIC_UTC_OFFSET ?? '+03:00';

function offsetMinutes(offset = clinicOffset()): number {
  const sign = offset.startsWith('-') ? -1 : 1;
  const [h, m] = offset.slice(1).split(':').map(Number);
  return sign * (h * 60 + m);
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const toHhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export function toClinicTime(instant: Date) {
  const local = new Date(instant.getTime() + offsetMinutes() * 60_000);
  return {
    dayOfWeek: local.getUTCDay(),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
    date: local.toISOString().slice(0, 10),
  };
}

export function fromClinicTime(date: string, minutes: number): Date {
  return new Date(`${date}T${toHhmm(minutes)}:00${clinicOffset()}`);
}

export function describeTime(isoInstant: string) {
  const { date, minutes } = toClinicTime(new Date(isoInstant));
  return `${date} at ${toHhmm(minutes)} (clinic time)`;
}

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);

export const weekdayOf = (date: string) =>
  new Date(`${date}T00:00:00Z`).getUTCDay();

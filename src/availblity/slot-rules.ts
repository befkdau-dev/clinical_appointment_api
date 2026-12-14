import {
  addDays,
  fromClinicTime,
  SLOT_MINUTES,
  toClinicTime,
  toMinutes,
  weekdayOf,
} from '../common/time.js';

export interface Window {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

/** Pure business rules: they take plain values, so they are easy to unit test. */

/** Touching windows (09:00-12:00 and 12:00-13:00) do not overlap. */
export function overlaps(a: Window, b: Window): boolean {
  return (
    a.dayOfWeek === b.dayOfWeek &&
    toMinutes(a.startTime) < toMinutes(b.endTime) &&
    toMinutes(b.startTime) < toMinutes(a.endTime)
  );
}

/** True when a whole appointment starting at `instant` fits inside one of the windows. */
export function isWithinHours(windows: Window[], instant: Date): boolean {
  const { dayOfWeek, minutes } = toClinicTime(instant);
  return windows.some(
    (w) =>
      w.dayOfWeek === dayOfWeek &&
      minutes >= toMinutes(w.startTime) &&
      minutes + SLOT_MINUTES <= toMinutes(w.endTime),
  );
}

/** Appointments start exactly on the hour or half hour. */
export const isOnGrid = (instant: Date) =>
  toClinicTime(instant).minutes % SLOT_MINUTES === 0 &&
  instant.getUTCSeconds() === 0 &&
  instant.getUTCMilliseconds() === 0;

export function freeTimes(
  windows: Window[],
  booked: Set<string>,
  now: Date,
  days: number,
): string[] {
  const today = toClinicTime(now).date;
  const result: string[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    for (const w of windows.filter((x) => x.dayOfWeek === weekdayOf(date))) {
      for (
        let m = toMinutes(w.startTime);
        m + SLOT_MINUTES <= toMinutes(w.endTime);
        m += SLOT_MINUTES
      ) {
        const start = fromClinicTime(date, m);
        if (start > now && !booked.has(start.toISOString()))
          result.push(start.toISOString());
      }
    }
  }
  return result.sort();
}

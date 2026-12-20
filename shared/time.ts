import type { StudyPeriod, Weekday } from './types';

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const PERIOD_WINDOWS: Record<StudyPeriod, { start: number; end: number }> = {
  Morning: { start: 5 * 60, end: 12 * 60 },
  Afternoon: { start: 12 * 60, end: 17 * 60 },
  Evening: { start: 17 * 60, end: 24 * 60 },
};

/** Parse HH:MM into minutes from midnight (0..1440). */
export function timeToMinutes(timeStr: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) {
    throw new Error(`Invalid time format: "${timeStr}". Expected HH:MM.`);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59 || (hours === 24 && minutes > 0)) {
    throw new Error(`Time out of range: "${timeStr}".`);
  }
  return hours * 60 + minutes;
}

/** Convert minutes from midnight (0..1440) into zero-padded HH:MM. */
export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Format HH:MM into 12-hour readable string like "9:00 AM". */
export function formatTimeDisplay(timeStr: string): string {
  const total = timeToMinutes(timeStr);
  const hours24 = Math.floor(total / 60) % 24;
  const minutes = total % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

/** Format duration in minutes into concise display like "1h 30m" or "45m". */
export function formatDuration(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

/** Parse YYYY-MM-DD in UTC safely without local timezone drift. */
export function parseIsoDateUTC(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid ISO date format: "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Format a UTC Date into YYYY-MM-DD. */
export function formatIsoDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Get today's local date as YYYY-MM-DD. */
export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Get deterministic weekday (0=Sun..6=Sat) for an ISO YYYY-MM-DD date. */
export function getWeekdayFromIso(dateStr: string): Weekday {
  return parseIsoDateUTC(dateStr).getUTCDay() as Weekday;
}

/** Add N days to a YYYY-MM-DD date string safely. */
export function addDaysIso(dateStr: string, offsetDays: number): string {
  const date = parseIsoDateUTC(dateStr);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return formatIsoDateUTC(date);
}

/** Return the 7 ISO dates (Mon..Sun) for the week containing `dateStr`. */
export function getWeekDatesMondayStart(dateStr: string): string[] {
  const weekday = getWeekdayFromIso(dateStr);
  const diffToMonday = weekday === 0 ? -6 : 1 - weekday;
  const monday = addDaysIso(dateStr, diffToMonday);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
}

/** Difference in whole calendar days: targetDate - baseDate. */
export function diffDaysIso(targetDate: string, baseDate: string): number {
  const msPerDay = 86_400_000;
  return Math.round(
    (parseIsoDateUTC(targetDate).getTime() - parseIsoDateUTC(baseDate).getTime()) / msPerDay
  );
}

/** Format YYYY-MM-DD into a compact friendly label like "Sun, Dec 20". */
export function formatDateShort(dateStr: string): string {
  const date = parseIsoDateUTC(dateStr);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** Classify a start/end minute range into a StudyPeriod based on midpoint. */
export function getPeriodForRange(startMin: number, endMin: number): StudyPeriod {
  const mid = (startMin + endMin) / 2;
  if (mid < PERIOD_WINDOWS.Morning.end) return 'Morning';
  if (mid < PERIOD_WINDOWS.Afternoon.end) return 'Afternoon';
  return 'Evening';
}

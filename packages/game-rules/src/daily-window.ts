import { addDays, localDateOf } from './local-date.ts';
import type { LocalDate } from './local-date.ts';

// The server accepts a Global Daily's date without knowing the player's zone (ADR 0119): a date
// is open while it is today or tomorrow somewhere on Earth, from UTC-12 to UTC+14.

const HOUR_MS = 3_600_000;
const utcDate = (instantMs: number): LocalDate => localDateOf(instantMs, 'UTC');

/** Whether a session for the daily of `date` can be started at `nowMs`. */
export function isDailyOpen(date: LocalDate, nowMs: number): boolean {
  return utcDate(nowMs - 12 * HOUR_MS) <= date && date <= addDays(utcDate(nowMs + 14 * HOUR_MS), 1);
}

/** The instant `date` has ended everywhere, in epoch ms: 12:00Z on the next day. */
export function dailyExpiresAt(date: LocalDate): number {
  return Date.parse(`${addDays(date, 1)}T12:00:00Z`);
}

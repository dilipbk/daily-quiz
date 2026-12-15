import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, dailyExpiresAt, isDailyOpen, parseLocalDate } from '../src/index.ts';
import { allZones, dateByOffset, dayBounds, offsetChanges2026 } from './support/zones.ts';

const at = (iso: string): number => Date.parse(iso);
const date = parseLocalDate;

describe('the dates a Global Daily session can be started for (DLY-02, DLY-07, OFF-01)', () => {
  it('opens every date that is today or tomorrow somewhere on Earth', () => {
    const now = at('2026-12-15T10:00:00Z');
    const open = [
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ];
    expect(open.filter((day) => isDailyOpen(date(day), now))).toEqual(open.slice(1, 5));
  });

  it('closes a date the instant it has ended everywhere, at 12:00Z the next day', () => {
    expect(isDailyOpen(date('2026-12-14'), at('2026-12-15T11:59:59.999Z'))).toBe(true);
    expect(isDailyOpen(date('2026-12-14'), at('2026-12-15T12:00:00Z'))).toBe(false);
  });

  it('opens a date when it becomes tomorrow at UTC+14, at 10:00Z two days before', () => {
    expect(isDailyOpen(date('2026-12-17'), at('2026-12-15T09:59:59.999Z'))).toBe(false);
    expect(isDailyOpen(date('2026-12-17'), at('2026-12-15T10:00:00Z'))).toBe(true);
  });

  it('expires a date at 12:00Z the next day, which is when it closes', () => {
    expect(dailyExpiresAt(date('2026-12-15'))).toBe(at('2026-12-16T12:00:00Z'));
    expect(dailyExpiresAt(date('2026-12-31'))).toBe(at('2027-01-01T12:00:00Z'));
  });

  /** A zone's own today and tomorrow are open, and its today has not expired before it ends. */
  const holds = (now: number, zone: string): boolean => {
    const today = dateByOffset(now, zone);
    return (
      isDailyOpen(today, now) &&
      isDailyOpen(addDays(today, 1), now) &&
      dailyExpiresAt(today) > dayBounds(today, zone).last
    );
  };

  it("opens every zone's today and tomorrow at any instant of 2026 and 2027", () => {
    const instant = fc.integer({
      min: at('2026-01-01T00:00:00Z'),
      max: at('2027-12-31T23:59:59Z'),
    });
    fc.assert(fc.property(instant, fc.constantFrom(...allZones), holds), { numRuns: 2000 });
  });

  it('holds through the first and last millisecond of every day in 2026 on which a zone changed its offset', () => {
    const broken = offsetChanges2026().filter(({ zone, date: day }) => {
      const { first, last } = dayBounds(day, zone);
      return !holds(first, zone) || !holds(last, zone);
    });
    expect(broken).toEqual([]);
  });
});

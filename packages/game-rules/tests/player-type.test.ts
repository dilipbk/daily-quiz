import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays, parseLocalDate, type LocalDate } from '../src/local-date.ts';
import { playerTypeOf, type PlayHistory } from '../src/player-type.ts';

// ADR 0136: five player types, worked out from the days played. The first rule that fits wins.

const today = parseLocalDate('2026-12-23');

/** A player who played this many days ago, on each of these days. */
const played = (daysAgo: readonly number[], rest: Partial<PlayHistory> = {}): PlayHistory => ({
  playedDates: daysAgo.map((days) => addDays(today, -days)),
  daysPlayed: daysAgo.length,
  globalDailyFinished: true,
  ...rest,
});

describe('playerTypeOf (ADR 0136)', () => {
  it('a player who has never played is on First day', () => {
    expect(playerTypeOf(played([], { globalDailyFinished: false }), today)).toBe('first_day');
  });

  it('First day lasts until a Global Daily is finished, or 7 days are played', () => {
    const quizzesOnly = { globalDailyFinished: false };
    expect(playerTypeOf(played([0, 1, 2, 3, 4, 5], quizzesOnly), today)).toBe('first_day');
    expect(playerTypeOf(played([0, 1, 2, 3, 4, 5, 6], quizzesOnly), today)).toBe('regular');
    expect(playerTypeOf(played([0]), today)).toBe('building');
  });

  it('Building has fewer than 7 days played, the last one today or yesterday', () => {
    expect(playerTypeOf(played([0, 1, 2, 3, 4, 5]), today)).toBe('building');
    expect(playerTypeOf(played([0, 1, 2, 3, 4, 5, 6]), today)).toBe('regular');
    expect(playerTypeOf(played([1]), today)).toBe('building');
    expect(playerTypeOf(played([2]), today)).toBe('occasional');
  });

  it('Regular played on 4 of the last 7 days, today included', () => {
    const longPlayer = { daysPlayed: 40 };
    expect(playerTypeOf(played([3, 4, 5, 6], longPlayer), today)).toBe('regular');
    expect(playerTypeOf(played([3, 4, 5, 7], longPlayer), today)).toBe('occasional');
    expect(playerTypeOf(played([0, 1, 2], longPlayer), today)).toBe('occasional');
  });

  it('Occasional last played up to 30 days ago, Returning before that', () => {
    const longPlayer = { daysPlayed: 40 };
    expect(playerTypeOf(played([30], longPlayer), today)).toBe('occasional');
    expect(playerTypeOf(played([31], longPlayer), today)).toBe('returning');
    expect(playerTypeOf(played([], longPlayer), today)).toBe('returning');
  });

  it('a day credited ahead of today, after a flight west, counts as played today', () => {
    expect(playerTypeOf(played([-1]), today)).toBe('building');
  });
});

describe('any history and date', () => {
  // ADR 0136's table, read from a whole history: each row on its own, with no order between them.
  const rows = (days: readonly number[], finished: boolean) => {
    const last = Math.min(...days, Infinity);
    const inLast7 = days.filter((day) => day <= 6).length;
    const few = days.length < 7;
    return [
      ['first_day', !finished && few],
      ['building', few && last <= 1],
      ['regular', inLast7 >= 4],
      ['occasional', last <= 30],
      ['returning', last > 30],
    ] as const;
  };
  const history = fc.uniqueArray(fc.integer({ min: 0, max: 60 }), { maxLength: 45 });
  const dates = fc.integer({ min: 0, max: 800 }).map((days) => addDays(today, days - 400));
  /** What the server sends of it: the dates of the last 30 days, and a count of them all. */
  const sent = (days: readonly number[], date: LocalDate, finished: boolean): PlayHistory => ({
    playedDates: days.filter((day) => day <= 30).map((day) => addDays(date, -day)),
    daysPlayed: days.length,
    globalDailyFinished: finished,
  });

  it('gives exactly one type, the first row of the table that fits', () => {
    fc.assert(
      fc.property(history, dates, fc.boolean(), (days, date, finished) => {
        const first = rows(days, finished).find(([, fits]) => fits)?.[0];
        expect(first).toBeDefined();
        expect(playerTypeOf(sent(days, date, finished), date)).toBe(first);
      }),
      { numRuns: 1000 },
    );
  });

  it('gives the next day the same type from yesterday’s answer as from a new one', () => {
    fc.assert(
      fc.property(history, dates, fc.boolean(), (days, date, finished) => {
        const nextDay = addDays(date, 1);
        const asked = sent(
          days.map((day) => day + 1),
          nextDay,
          finished,
        );
        expect(playerTypeOf(sent(days, date, finished), nextDay)).toBe(
          playerTypeOf(asked, nextDay),
        );
      }),
      { numRuns: 300 },
    );
  });
});

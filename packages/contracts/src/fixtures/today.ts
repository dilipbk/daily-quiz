import type { Today } from '../areas/today.ts';

// One player of each type (ADR 0136), on the date of the progress fixtures. The fake server moves
// the dates to its caller's today.

const asOf = { serverTime: '2026-11-21T12:13:23.371Z', asOfDate: '2026-11-21' };

/** The dates played on these days of November 2026. */
const november = (...days: number[]) =>
  days.map((day) => `2026-11-${String(day).padStart(2, '0')}`);
const days = (from: number, to: number) =>
  november(...Array.from({ length: to - from + 1 }, (_, index) => from + index));

export const todayFixtures = {
  /** `newPlayerProgressFixture`'s: nothing played yet. */
  firstDay: {
    ...asOf,
    playedDates: [],
    daysPlayed: 0,
    globalDailyFinished: false,
    yesterday: null,
    interests: [],
  },
  /** `buildingProgressFixture`'s: two days in a row. Yesterday had too few players for a rank. */
  building: {
    ...asOf,
    playedDates: november(19, 20),
    daysPlayed: 2,
    globalDailyFinished: true,
    yesterday: { correctCount: 6, questionCount: 8, percentile: null },
    interests: ['science', 'geography', 'history'],
  },
  /** `hundredDayStreakProgressFixture`'s: every day, today's included. */
  regular: {
    ...asOf,
    playedDates: days(1, 21),
    daysPlayed: 118,
    globalDailyFinished: true,
    yesterday: { correctCount: 7, questionCount: 8, percentile: 72 },
    interests: ['science', 'geography', 'history'],
  },
  /** `regularProgressFixture`'s: twelve days, up to yesterday. */
  regularBefore: {
    ...asOf,
    playedDates: days(9, 20),
    daysPlayed: 46,
    globalDailyFinished: true,
    yesterday: { correctCount: 7, questionCount: 8, percentile: 72 },
    interests: ['science', 'geography', 'history'],
  },
  /** `regularPlayedProgressFixture`'s: the same, with today's. */
  regularPlayed: {
    ...asOf,
    playedDates: days(9, 21),
    daysPlayed: 47,
    globalDailyFinished: true,
    yesterday: { correctCount: 7, questionCount: 8, percentile: 72 },
    interests: ['science', 'geography', 'history'],
  },
  /** `frozenStreakProgressFixture`'s: twelve days, then yesterday, which a freeze covered. */
  frozen: {
    ...asOf,
    playedDates: days(8, 19),
    daysPlayed: 46,
    globalDailyFinished: true,
    yesterday: null,
    interests: ['science', 'geography', 'history'],
  },
  /** `occasionalProgressFixture`'s: two of the last seven days. */
  occasional: {
    ...asOf,
    playedDates: november(3, 9, 16, 19),
    daysPlayed: 14,
    globalDailyFinished: true,
    yesterday: null,
    interests: ['science', 'geography', 'history'],
  },
  /** `returningProgressFixture`'s: no day in the last thirty. */
  returning: {
    ...asOf,
    playedDates: [],
    daysPlayed: 41,
    globalDailyFinished: true,
    yesterday: null,
    interests: ['science', 'geography', 'history'],
  },
} satisfies Record<string, Today>;

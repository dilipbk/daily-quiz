import { parseLocalDate, playerTypeOf } from '@repo/game-rules';
import { describe, expect, it } from 'vitest';
import { getToday, todaySchema, type Today } from '../src/areas/today.ts';
import { progressQueryFixture, todayFixtures } from '../src/fixtures/index.ts';
import { accepts, withValue, without } from './support.ts';

// `GET /me/today`: what Today needs to know about the player beside their progress (ADR 0139).

const { regular, returning } = todayFixtures;
const typeOf = (today: Today) =>
  playerTypeOf(
    { ...today, playedDates: today.playedDates.map(parseLocalDate) },
    parseLocalDate(today.asOfDate),
  );

describe('GET /me/today', () => {
  it('needs a player session and the device’s zone, as progress does', () => {
    expect(getToday).toMatchObject({ method: 'GET', path: '/me/today', access: 'player' });
    expect(accepts(getToday.query, progressQueryFixture)).toBe(true);
    expect(accepts(getToday.query, {})).toBe(false);
  });

  it('ADR 0136: there is one fake player of each type', () => {
    expect(typeOf(todayFixtures.firstDay)).toBe('first_day');
    expect(typeOf(todayFixtures.building)).toBe('building');
    expect(typeOf(todayFixtures.regular)).toBe('regular');
    expect(typeOf(todayFixtures.occasional)).toBe('occasional');
    expect(typeOf(todayFixtures.returning)).toBe('returning');
    for (const today of Object.values(todayFixtures))
      expect(todaySchema.parse(today)).toEqual(today);
  });

  it('the dates played are real dates, each once', () => {
    const withDates = (dates: string[]) => withValue(returning, 'playedDates', dates);
    expect(accepts(todaySchema, withDates(['2026-11-19', '2026-11-20']))).toBe(true);
    expect(accepts(todaySchema, withDates(['2026-11-20', '2026-11-20']))).toBe(false);
    expect(accepts(todaySchema, withDates(['2026-11-31']))).toBe(false);
  });

  it('DLY-06: yesterday has a score, and a rank only where one is shown', () => {
    const withYesterday = (yesterday: unknown) => withValue(regular, 'yesterday', yesterday);
    expect(accepts(todaySchema, withYesterday(null))).toBe(true);
    const score = { correctCount: 6, questionCount: 8 };
    expect(accepts(todaySchema, withYesterday({ ...score, percentile: null }))).toBe(true);
    expect(accepts(todaySchema, withYesterday({ ...score, percentile: 101 }))).toBe(false);
    expect(accepts(todaySchema, withYesterday(score))).toBe(false);
  });

  it('says which date it took as today', () => {
    expect(accepts(todaySchema, without(regular, 'asOfDate'))).toBe(false);
  });
});

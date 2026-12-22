import { describe, expect, it } from 'vitest';

import { parseLocalDate } from '../src/local-date.ts';
import { optimisticProgress } from '../src/optimistic-progress.ts';
import { DEFAULT_GAME_RULES } from '../src/rules.ts';

const monday = parseLocalDate('2026-03-02');
const tuesday = parseLocalDate('2026-03-03');
const progress = {
  asOfDate: '2026-03-02',
  xp: { total: 500, today: 10 },
  streak: { current: 3, best: 3, lastCreditedDate: '2026-03-01' },
  level: 4,
};

describe('optimisticProgress (STK-02, XP-04)', () => {
  it('adds a day for each day the unsent sessions credit, and raises the best with it', () => {
    const shown = optimisticProgress(progress, [
      { date: tuesday, xp: 20 },
      { date: monday, xp: 20 },
      { date: monday, xp: 20 },
    ]);
    expect(shown.streak).toEqual({ current: 5, best: 5, lastCreditedDate: '2026-03-03' });
  });

  it('adds no day the server has already credited', () => {
    const credited = {
      ...progress,
      streak: { current: 4, best: 6, lastCreditedDate: '2026-03-02' },
    };
    expect(optimisticProgress(credited, [{ date: monday, xp: 20 }]).streak).toEqual(
      credited.streak,
    );
  });

  it('counts the XP of a session that leaves the streak alone, and adds no day for it', () => {
    const shown = optimisticProgress(progress, [{ date: monday, xp: 20, streak: false }]);
    expect(shown.streak).toEqual(progress.streak);
    expect(shown.xp).toEqual({ total: 520, today: 30 });
  });

  it('adds the capped XP to the total, and to today only what today earned', () => {
    const cap = DEFAULT_GAME_RULES.xp.offlineDailyCap;
    const shown = optimisticProgress(progress, [
      { date: monday, xp: cap },
      { date: monday, xp: 50 },
      { date: tuesday, xp: 20 },
    ]);
    expect(shown.xp).toEqual({ total: 500 + cap + 20, today: 10 + cap });
  });

  it('keeps everything else the server said, and changes nothing with nothing unsent', () => {
    expect(optimisticProgress(progress, [])).toEqual(progress);
  });
});

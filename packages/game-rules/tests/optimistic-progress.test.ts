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
    const shown = optimisticProgress(
      progress,
      [
        { date: tuesday, xp: 20 },
        { date: monday, xp: 20 },
        { date: monday, xp: 20 },
      ],
      monday,
    );
    expect(shown.streak).toEqual({ current: 5, best: 5, lastCreditedDate: '2026-03-03' });
  });

  it('adds no day the server has already credited', () => {
    const credited = {
      ...progress,
      streak: { current: 4, best: 6, lastCreditedDate: '2026-03-02' },
    };
    expect(optimisticProgress(credited, [{ date: monday, xp: 20 }], monday).streak).toEqual(
      credited.streak,
    );
  });

  it('adds the capped XP to the total, and to today only what today earned', () => {
    const cap = DEFAULT_GAME_RULES.xp.offlineDailyCap;
    const shown = optimisticProgress(
      progress,
      [
        { date: monday, xp: cap },
        { date: monday, xp: 50 },
        { date: tuesday, xp: 20 },
      ],
      monday,
    );
    expect(shown.xp).toEqual({ total: 500 + cap + 20, today: 10 + cap });
  });

  it("starts today at 0 XP once the device's date is past the server's (XP-03)", () => {
    expect(optimisticProgress(progress, [], tuesday).xp).toEqual({ total: 500, today: 0 });
    const pending = [
      { date: monday, xp: 20 },
      { date: tuesday, xp: 30 },
    ];
    expect(optimisticProgress(progress, pending, tuesday).xp).toEqual({ total: 550, today: 30 });
  });

  it("keeps the server's today when the device's date is behind it", () => {
    const sunday = parseLocalDate('2026-03-01');
    expect(optimisticProgress(progress, [{ date: monday, xp: 20 }], sunday).xp.today).toBe(30);
  });

  it('keeps everything else the server said, and changes nothing with nothing unsent', () => {
    expect(optimisticProgress(progress, [], monday)).toEqual(progress);
  });
});

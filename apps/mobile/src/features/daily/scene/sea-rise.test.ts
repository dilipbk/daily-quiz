import { describe, expect, it } from '@jest/globals';
import { dailyGoalProgress } from '@repo/game-rules';

import { seaRiseOf } from './sea-rise';

describe('the goal as a sea level (XP-03, ADR 0137 decision 5)', () => {
  it.each([
    [0, 0, 0],
    [25, 35, 17],
    [50, 420, 420],
    [80, 420, 420],
  ])('at %i of 50 XP the sea rises %i units, and %i on a small phone', (xp, rise, small) => {
    const goal = dailyGoalProgress(xp, 'regular');
    expect(seaRiseOf(goal, false)).toBe(rise);
    expect(seaRiseOf(goal, true)).toBe(small);
  });

  it('stays below the page one XP short of the goal', () => {
    expect(seaRiseOf(dailyGoalProgress(49, 'regular'), false)).toBeCloseTo(68.6);
  });
});

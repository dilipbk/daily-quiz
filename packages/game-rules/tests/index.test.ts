import { describe, expect, it } from 'vitest';

import * as gameRules from '../src/index.ts';

describe('@repo/game-rules', () => {
  it('exports its rules and nothing internal', () => {
    expect(Object.keys(gameRules).sort()).toEqual([
      'DEFAULT_GAME_RULES',
      'addDays',
      'cappedPendingXp',
      'dailyExpiresAt',
      'dailyGoalProgress',
      'daysBetween',
      'deriveStreak',
      'earnsFirstFreeze',
      'freezeCoveredYesterday',
      'isDailyOpen',
      'isQualifyingSession',
      'isValidTimeZone',
      'levelForXp',
      'levelProgress',
      'levelsGained',
      'localDateOf',
      'localDateOrOffset',
      'milestoneReachedOn',
      'nextDateAt',
      'nextMilestone',
      'optimisticProgress',
      'optimisticStreak',
      'optimisticXp',
      'parseLocalDate',
      'playerTypeOf',
      'sessionXp',
      'showsAtRisk',
      'streakFromCompletions',
      'xpToReachLevel',
    ]);
  });
});

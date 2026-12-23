import type { DailyGoalProgress } from '@repo/game-rules';

/** At the goal the sea covers the page. */
const goalMetRise = 420;

/**
 * How far the sea stands above its lowest level, in the picture's 390 by 844 units: the daily goal
 * (XP-03, ADR 0137 decision 5). On a small phone it stops lower, clear of the words.
 */
export const seaRiseOf = ({ fraction, met }: DailyGoalProgress, smallPhone: boolean) =>
  met ? goalMetRise : fraction * (smallPhone ? 34 : 70);

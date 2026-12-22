import { addDays, type LocalDate } from './local-date.ts';

/** Which kind of player Today speaks to (ADR 0136). It changes the words, never the layout. */
export type PlayerType = 'first_day' | 'building' | 'regular' | 'occasional' | 'returning';

/** A player's days played: local dates credited with a qualifying session (STK-01, STK-03). */
export interface PlayHistory {
  /** The ones of the last 30 days. */
  readonly playedDates: readonly LocalDate[];
  /** All of them, counted. */
  readonly daysPlayed: number;
  readonly globalDailyFinished: boolean;
}

// ADR 0136's limits, all tunable: here until launch data asks for a change without a release.
const daysOfBuilding = 7;
const regularDays = 4;
const recentDays = 30;

/** The player type on `today`: the first rule that fits wins (ADR 0136). */
export function playerTypeOf(
  { playedDates, daysPlayed, globalDailyFinished }: PlayHistory,
  today: LocalDate,
): PlayerType {
  /** How many days were played on this many days ago, or since. */
  const playedSince = (daysAgo: number) => {
    const from = addDays(today, -daysAgo);
    return playedDates.filter((date) => date >= from).length;
  };
  const isNew = daysPlayed < daysOfBuilding;
  if (isNew && !globalDailyFinished) return 'first_day';
  if (isNew && playedSince(1) > 0) return 'building';
  // Six days ago to today: the last 7 days include today.
  if (playedSince(6) >= regularDays) return 'regular';
  return playedSince(recentDays) > 0 ? 'occasional' : 'returning';
}

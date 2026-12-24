import { parseLocalDate, type LocalDate } from './local-date.ts';
import { DEFAULT_GAME_RULES, type GameRules } from './rules.ts';
import { optimisticStreak } from './streak.ts';
import { cappedPendingXp, optimisticXp, type PendingXp } from './xp.ts';

/** The part of the server's progress that sessions not yet sent can change. */
interface ShownProgress {
  readonly asOfDate: string;
  readonly xp: { readonly total: number; readonly today: number };
  readonly streak: {
    readonly current: number;
    readonly best: number;
    readonly lastCreditedDate: string | null;
  };
}

/**
 * The server's progress with the sessions it hasn't answered yet: a day added for each day they
 * credit (STK-02), and their XP capped per local day (XP-04). The server's figures replace them.
 * Once `deviceDate` is past the server's `asOfDate`, today's XP is only what waits for that date.
 */
export function optimisticProgress<P extends ShownProgress>(
  progress: P,
  pending: readonly PendingXp[],
  deviceDate: LocalDate,
  rules: GameRules = DEFAULT_GAME_RULES,
): P {
  const days = [...new Set(pending.map(({ date }) => date))].sort();
  const streak = days.reduce((streak, date) => {
    const current = optimisticStreak(streak, date);
    const last = streak.lastCreditedDate;
    return {
      ...streak,
      current,
      best: Math.max(streak.best, current),
      lastCreditedDate: last !== null && last > date ? last : date,
    };
  }, progress.streak);
  const asOfDate = parseLocalDate(progress.asOfDate);
  const isNewDay = deviceDate > asOfDate;
  const today = isNewDay ? deviceDate : asOfDate;
  return {
    ...progress,
    asOfDate: today,
    streak,
    xp: {
      total: optimisticXp(progress.xp.total, pending, rules),
      today: (isNewDay ? 0 : progress.xp.today) + (cappedPendingXp(pending, rules).get(today) ?? 0),
    },
  };
}

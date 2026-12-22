import { parseLocalDate } from './local-date.ts';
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

/** `streak: false` is a session that earns XP and leaves the streak alone. */
interface PendingSession extends PendingXp {
  readonly streak?: boolean;
}

/**
 * The server's progress with the sessions it hasn't answered yet: a day added for each day they
 * credit (STK-02), and their XP capped per local day (XP-04). The server's figures replace them.
 */
export function optimisticProgress<P extends ShownProgress>(
  progress: P,
  pending: readonly PendingSession[],
  rules: GameRules = DEFAULT_GAME_RULES,
): P {
  const crediting = pending.filter(({ streak }) => streak !== false);
  const days = [...new Set(crediting.map(({ date }) => date))].sort();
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
  const today = cappedPendingXp(pending, rules).get(parseLocalDate(progress.asOfDate)) ?? 0;
  return {
    ...progress,
    streak,
    xp: {
      total: optimisticXp(progress.xp.total, pending, rules),
      today: progress.xp.today + today,
    },
  };
}

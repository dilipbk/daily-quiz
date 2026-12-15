import type { Progress } from '@repo/contracts';
import {
  DEFAULT_GAME_RULES,
  deriveStreak,
  levelForXp,
  localDateOrOffset,
  type LocalDate,
} from '@repo/game-rules';
import type { Executor, Tx } from '../db/client.ts';
import * as queries from './queries.ts';

/** When and where the player is, which decides their today. */
export interface PlayerClock {
  readonly nowMs: number;
  readonly timeZone: string;
  readonly utcOffsetMinutes: number;
}

/** What one completed session adds. */
export interface Credit {
  readonly sessionId: string;
  readonly date: LocalDate;
  readonly xp: number;
  /** Whether the date becomes a streak day (STK-01). */
  readonly qualifies: boolean;
}

/**
 * The player's progress, with `credit` counted when one is given. The streak is derived on each
 * read, because a day that ends changes it with no write (ADR 0121).
 */
export async function progressOf(
  executor: Executor,
  playerId: string,
  { nowMs, timeZone, utcOffsetMinutes }: PlayerClock,
  credit?: Credit,
): Promise<Progress> {
  const today = localDateOrOffset(nowMs, timeZone, utcOffsetMinutes);
  const stored = await queries.findProgress(executor, playerId, today);
  if (stored === undefined) throw new Error('A signed-in player has no profile.');
  const xp = credit?.xp ?? 0;
  const total = stored.xpTotal + xp;
  const streak = deriveStreak(
    credit?.qualifies ? [...stored.creditedDates, credit.date] : stored.creditedDates,
    today,
  );
  return {
    serverTime: new Date(nowMs).toISOString(),
    asOfDate: today,
    xp: { total, today: stored.xpToday + (credit?.date === today ? xp : 0) },
    level: levelForXp(total),
    streak: {
      current: streak.current,
      best: Math.max(stored.bestStreak, streak.best),
      freezesHeld: streak.freezesHeld,
      status: streak.status,
      lastCreditedDate: streak.lastCreditedDate,
    },
    dailyGoal: { tier: stored.tier, target: DEFAULT_GAME_RULES.dailyGoal[stored.tier] },
  };
}

/**
 * Writes `credit` and the `progress` that `progressOf` made with it. The caller holds the
 * player's lock and has stored the session's completion in the same transaction.
 */
export async function appendCredit(
  tx: Tx,
  playerId: string,
  { sessionId, date, xp, qualifies }: Credit,
  progress: Progress,
): Promise<void> {
  const day = { playerId, sessionId, localDate: date };
  await queries.insertXpEvent(tx, { ...day, amount: xp });
  if (qualifies) await queries.insertStreakDay(tx, day);
  await queries.upsertProgress(tx, {
    playerId,
    xpTotal: progress.xp.total,
    bestStreak: progress.streak.best,
  });
}

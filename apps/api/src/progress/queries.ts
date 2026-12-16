import type { DailyGoalTier } from '@repo/contracts';
import type { LocalDate } from '@repo/game-rules';
import { eq, sql } from 'drizzle-orm';
import type { Executor } from '../db/client.ts';
import { profiles } from '../identity/tables.ts';
import { playerProgress, streakDays, xpEvents } from './tables.ts';

/** All a player's progress is worked out from, in one statement and so from one moment. */
export async function findProgress(executor: Executor, playerId: string, today: LocalDate) {
  const [row] = await executor
    .select({
      tier: sql<DailyGoalTier>`${profiles.dailyGoal}`,
      xpTotal: sql<number>`coalesce(${playerProgress.xpTotal}, 0)`,
      bestStreak: sql<number>`coalesce(${playerProgress.bestStreak}, 0)`,
      xpToday: sql<number>`(SELECT coalesce(sum(amount), 0)::int FROM ${xpEvents}
        WHERE player_id = ${playerId} AND local_date = ${today})`,
      creditedDates: sql<
        LocalDate[]
      >`(SELECT coalesce(json_agg(local_date), '[]') FROM ${streakDays}
        WHERE player_id = ${playerId})`,
    })
    .from(profiles)
    .leftJoin(playerProgress, eq(playerProgress.playerId, profiles.playerId))
    .where(eq(profiles.playerId, playerId));
  return row;
}

export async function insertXpEvent(
  executor: Executor,
  row: { playerId: string; sessionId: string; localDate: LocalDate; amount: number },
): Promise<void> {
  await executor.insert(xpEvents).values(row);
}

/** Does nothing when the date is credited already. */
export async function insertStreakDay(
  executor: Executor,
  row: { playerId: string; sessionId: string; localDate: LocalDate },
): Promise<void> {
  await executor
    .insert(streakDays)
    .values(row)
    .onConflictDoNothing({ target: [streakDays.playerId, streakDays.localDate] });
}

export async function upsertProgress(
  executor: Executor,
  row: { playerId: string; xpTotal: number; bestStreak: number },
): Promise<void> {
  await executor
    .insert(playerProgress)
    .values(row)
    .onConflictDoUpdate({
      target: playerProgress.playerId,
      set: { xpTotal: row.xpTotal, bestStreak: row.bestStreak, updatedAt: sql`now()` },
    });
}

import { and, eq } from 'drizzle-orm';
import type { Executor } from '../db/client.ts';
import { sessions } from './tables.ts';

const dailyRow = {
  id: sessions.id,
  date: sessions.localDate,
  contentVersion: sessions.contentVersion,
  createdAt: sessions.createdAt,
  expiresAt: sessions.expiresAt,
};

export type DailySessionRow = NonNullable<Awaited<ReturnType<typeof findDailySession>>>;

/** The player's session of the Global Daily of a date, by its unique key. */
export async function findDailySession(executor: Executor, playerId: string, date: string) {
  const [row] = await executor
    .select(dailyRow)
    .from(sessions)
    .where(
      and(
        eq(sessions.playerId, playerId),
        eq(sessions.source, 'global_daily'),
        eq(sessions.localDate, date),
      ),
    );
  return row;
}

/** The new session, or nothing when the player already has one for the date. */
export async function insertDailySession(
  executor: Executor,
  row: { playerId: string; date: string; contentVersion: string; expiresAt: Date },
) {
  const [inserted] = await executor
    .insert(sessions)
    .values({
      playerId: row.playerId,
      source: 'global_daily',
      mode: 'standard',
      localDate: row.date,
      contentVersion: row.contentVersion,
      expiresAt: row.expiresAt,
    })
    .onConflictDoNothing({ target: [sessions.playerId, sessions.source, sessions.localDate] })
    .returning(dailyRow);
  return inserted;
}

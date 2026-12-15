import type { CreateSession, Session } from '@repo/contracts';
import { dailyExpiresAt, isDailyOpen, parseLocalDate } from '@repo/game-rules';
import { liveDaily } from '../content/index.ts';
import type { Db } from '../db/client.ts';
import { ApiError } from '../http/problem.ts';
import * as queries from './queries.ts';

/**
 * The player's session of a Global Daily, made on the first call (ADR 0119). No transaction and
 * no player lock: each step is one statement, and the unique key decides a race.
 */
export async function createSession(
  db: Db,
  playerId: string,
  input: CreateSession,
  nowMs: number,
): Promise<Session> {
  // shortcut: no Daily 5 and no quiz session yet; BE-18 and BE-13b add them.
  if (input.source === 'daily_5') throw new ApiError('daily_not_available');
  if (input.source === 'quiz') throw new ApiError('not_found');
  const date = parseLocalDate(input.date);
  // The same answer as for a date with no daily, so a far-off daily can't be probed for.
  if (!isDailyOpen(date, nowMs)) throw new ApiError('daily_not_available');

  const held = await queries.findDailySession(db, playerId, date);
  if (held !== undefined) return sessionOf(held, nowMs);
  const contentVersion = await liveDaily(db, date);
  if (contentVersion === undefined) throw new ApiError('daily_not_available');
  const row =
    (await queries.insertDailySession(db, {
      playerId,
      date,
      contentVersion,
      expiresAt: new Date(dailyExpiresAt(date)),
    })) ??
    // Another request won. Its row is committed by now, and a new statement sees it.
    (await queries.findDailySession(db, playerId, date));
  if (row === undefined) throw new Error('A session that conflicted could not be read.');
  return sessionOf(row, nowMs);
}

function sessionOf(row: queries.DailySessionRow, nowMs: number): Session {
  return {
    id: row.id,
    source: 'global_daily',
    mode: 'standard',
    // shortcut: every session is open until BE-06 stores completions.
    status: 'open',
    date: row.date,
    contentVersion: row.contentVersion,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    serverTime: new Date(nowMs).toISOString(),
    result: null,
  };
}

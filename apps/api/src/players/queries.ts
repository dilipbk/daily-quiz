import { eq, sql } from 'drizzle-orm';
import type { Executor, Tx } from '../db/client.ts';
import { players } from './tables.ts';

// A player is locked with an advisory lock, not `SELECT … FOR UPDATE`: the application's role
// holds no UPDATE on `players`, and Postgres needs one for a row lock. The advisory lock
// serialises a player's commands without widening that grant, writes nothing, and does not
// block other transactions' foreign-key checks on the row (ADR 0092).

/** A new player, its id and creation time chosen by the database. */
export async function insertPlayer(executor: Executor): Promise<{ id: string; createdAt: Date }> {
  const [player] = await executor
    .insert(players)
    .values({})
    .returning({ id: players.id, createdAt: players.createdAt });
  if (player === undefined) throw new Error('INSERT … RETURNING returned no row.');
  return player;
}

/**
 * Locks the player until `tx` commits or rolls back, so a second command on the same player
 * waits for this one to finish (roadmap §7). False when there is no such player.
 */
export async function lockPlayer(tx: Tx, playerId: string): Promise<boolean> {
  // The key hashes the id as Postgres prints a uuid, so one written in capitals or without hyphens,
  // which names the same row, takes the same lock. A malformed id fails the cast with 22P02
  // before any lock is taken.
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended('player:' || ${playerId}::uuid::text, 0))`,
  );
  // A second statement, after the lock: under READ COMMITTED a statement's snapshot is taken
  // before it waits, so a check in the same statement could answer from a state the lock's
  // previous holder has since committed over.
  const rows = await tx.select({ id: players.id }).from(players).where(eq(players.id, playerId));
  return rows.length > 0;
}

import type { Executor, Tx } from '../db/client.ts';
import * as queries from './queries.ts';

// What the players module offers other modules (ADR 0091): every write path starts by creating
// or locking a player, inside the caller's own transaction. Each takes the caller's executor
// first (decision 4) and opens no transaction of its own.

/** A new player, its id and creation time chosen by the database. */
export async function insertPlayer(executor: Executor): Promise<{ id: string; createdAt: Date }> {
  return queries.insertPlayer(executor);
}

/**
 * Locks the player until `tx` commits or rolls back, so a second command on the same player
 * waits for this one to finish (roadmap §7). False when there is no such player.
 */
export async function lockPlayer(tx: Tx, playerId: string): Promise<boolean> {
  return queries.lockPlayer(tx, playerId);
}

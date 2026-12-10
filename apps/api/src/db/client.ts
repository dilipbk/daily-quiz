import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from './pool.ts';

// The Drizzle client: the SQL-style builder only, so no relational schema is passed (ADR 0054).
// Modules' queries take an `Executor` first, so one function serves a command's transaction and
// a plain read alike (ADR 0091).

export type Db = NodePgDatabase;

/** The transaction Drizzle hands to `db.transaction`'s callback. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** What a query runs on: the database, or a command's open transaction. */
export type Executor = Db | Tx;

export function createDb(pool: Pool): Db {
  return drizzle({ client: pool });
}

/**
 * Runs `run` in one transaction: committed when it resolves, rolled back when it throws. A
 * command opens exactly one, in its service (ADR 0091 decision 4); having one named place to
 * open them keeps that reviewable.
 */
export async function inTransaction<T>(db: Db, run: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(run);
}

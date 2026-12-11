import { DrizzleQueryError } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { dbErrorFields } from './errors.ts';
import type { Pool } from './pool.ts';

// The Drizzle client: the SQL-style builder only, so no relational schema is passed (ADR 0054).
// Modules' queries take an `Executor` first, so one function serves a command's transaction and
// a plain read alike (ADR 0091).

/** The database: Drizzle on one of the API's pools. */
export type Db = NodePgDatabase & { readonly $client: Pool };

/** The transaction Drizzle hands to `db.transaction`'s callback. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** What a query runs on: the database, or a command's open transaction. */
export type Executor = Db | Tx;

export function createDb(pool: Pool): Db {
  return drizzle({ client: pool });
}

/**
 * True when a statement failed on the client's side, with no answer from the server: pg's
 * `query_timeout`, or a connection lost mid-statement. The connection may still be busy with it,
 * so it must not be used again. A server's error (it has a SQLSTATE) leaves the connection in
 * step, as does an error the transaction's own code throws.
 */
function leftConnectionBusy(error: unknown): error is Error {
  return error instanceof DrizzleQueryError && dbErrorFields(error) === undefined;
}

/**
 * Runs `run` in one transaction: committed when it resolves, rolled back when it throws. A
 * command opens exactly one, in its service (ADR 0091 decision 4); having one named place to
 * open them keeps that reviewable. The connection is checked out here rather than by Drizzle,
 * which gives it back to the pool however the transaction ended: one whose BEGIN, statement,
 * COMMIT or ROLLBACK got no answer is released with that error, so pg-pool closes it.
 */
export async function inTransaction<T>(db: Db, run: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await db.$client.connect();
  let failure: Error | undefined;
  try {
    return await drizzle({ client }).transaction(run);
  } catch (error) {
    if (leftConnectionBusy(error)) failure = error;
    throw error;
  } finally {
    client.release(failure);
  }
}

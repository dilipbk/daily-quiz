import { Pool, type PoolConfig } from 'pg';
import type { Logger } from '../observability/log.ts';
import { dbErrorFields } from './errors.ts';

// The API's two connection pools, both as the application's role (D2, BE-02). Code outside
// src/db takes the `Pool` type from here and never imports `pg` itself (ADR 0091).
export type { Pool } from 'pg';

export interface Pools {
  /** Every query a request or a job sends. */
  readonly main: Pool;
  /**
   * The rate limiter's counters alone, so a burst of limited requests cannot take the
   * connections the requests it lets through need, and a slow count fails fast.
   */
  readonly limiter: Pool;
  end(): Promise<void>;
}

/** What `pg_stat_activity` shows for the API's sessions. */
const APPLICATION_NAME = 'daily-quiz-api';

const MAIN_MAX_CONNECTIONS = 10;
const MAIN_CONNECT_TIMEOUT_MS = 2_000;
const MAIN_STATEMENT_TIMEOUT_MS = 5_000;
/** Ends a session that holds a transaction open and idle, and so its locks. */
const MAIN_IDLE_IN_TRANSACTION_TIMEOUT_MS = 10_000;

const LIMITER_MAX_CONNECTIONS = 2;
const LIMITER_CONNECT_TIMEOUT_MS = 200;
const LIMITER_STATEMENT_TIMEOUT_MS = 200;

type PoolName = 'main' | 'limiter';

function createPool(
  databaseUrl: string,
  name: PoolName,
  logger: Logger,
  settings: PoolConfig,
): Pool {
  const pool = new Pool({
    connectionString: databaseUrl,
    application_name: APPLICATION_NAME,
    // Every session keeps time in UTC, so `now()::date` and a `timestamptz` printed as text never
    // depend on the server's setting. A local day is computed in the rule packages, not in SQL.
    options: '-c TimeZone=UTC',
    ...settings,
  });
  // The server ends a session on a restart, a failover or a timeout, between two statements as
  // often as not. The client emits `error`, which with no listener would stop the process. pg-pool
  // listens only while the client is idle, so each client gets a listener of its own for life:
  // the statement that next runs on it fails, and the pool replaces it. The line names the pool
  // and the server's SQLSTATE, never the error's message (CS-26).
  pool.on('connect', (client) => {
    client.on('error', (error) => {
      logger.warn('database connection lost', {
        pool: name,
        sqlstate: dbErrorFields(error)?.sqlstate,
      });
    });
  });
  // pg-pool passes an idle client's error on to the pool, which throws one nobody listens for.
  // The client's own listener has already logged it.
  pool.on('error', () => undefined);
  return pool;
}

/** Builds both pools. Neither opens a connection until its first query. */
export function createPools(databaseUrl: string, logger: Logger): Pools {
  const main = createPool(databaseUrl, 'main', logger, {
    max: MAIN_MAX_CONNECTIONS,
    connectionTimeoutMillis: MAIN_CONNECT_TIMEOUT_MS,
    statement_timeout: MAIN_STATEMENT_TIMEOUT_MS,
    idle_in_transaction_session_timeout: MAIN_IDLE_IN_TRANSACTION_TIMEOUT_MS,
  });
  const limiter = createPool(databaseUrl, 'limiter', logger, {
    max: LIMITER_MAX_CONNECTIONS,
    connectionTimeoutMillis: LIMITER_CONNECT_TIMEOUT_MS,
    statement_timeout: LIMITER_STATEMENT_TIMEOUT_MS,
  });
  return {
    main,
    limiter,
    end: async () => {
      await Promise.all([main.end(), limiter.end()]);
    },
  };
}

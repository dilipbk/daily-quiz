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

// Each pool's statements are bounded twice (ADR 0094 decision 4): by `statement_timeout`, which
// the server enforces and answers with SQLSTATE 57014, and by pg's `query_timeout` on the client,
// a little above it. The server's cancel normally comes first; the client's timer ends a query
// on a connection that has gone silent, which would otherwise wait for TCP to give up. pg 8.23
// leaves such a connection busy, so whatever checks a client out releases it with the error and
// pg-pool closes it rather than handing it out again (`pool.query` does so itself).
const MAIN_MAX_CONNECTIONS = 10;
const MAIN_CONNECT_TIMEOUT_MS = 2_000;
const MAIN_STATEMENT_TIMEOUT_MS = 5_000;
const MAIN_QUERY_TIMEOUT_MS = 5_500;
/** Ends a session that holds a transaction open and idle, and so its locks. */
const MAIN_IDLE_IN_TRANSACTION_TIMEOUT_MS = 10_000;

const LIMITER_MAX_CONNECTIONS = 2;
const LIMITER_CONNECT_TIMEOUT_MS = 200;
const LIMITER_STATEMENT_TIMEOUT_MS = 200;
const LIMITER_QUERY_TIMEOUT_MS = 300;

/**
 * Every session keeps time in UTC, so `now()::date` and a `timestamptz` printed as text never
 * depend on the server's setting. A local day is computed in the rule packages, not in SQL.
 */
const SESSION_TIME_ZONE = '-c TimeZone=UTC';

/**
 * The session a main-pool connection has: its name, its time zone and its timeouts. The test
 * harness opens its pools with it too, so a test runs in the session production has (D3).
 */
export const MAIN_SESSION = {
  application_name: APPLICATION_NAME,
  options: SESSION_TIME_ZONE,
  connectionTimeoutMillis: MAIN_CONNECT_TIMEOUT_MS,
  statement_timeout: MAIN_STATEMENT_TIMEOUT_MS,
  query_timeout: MAIN_QUERY_TIMEOUT_MS,
  idle_in_transaction_session_timeout: MAIN_IDLE_IN_TRANSACTION_TIMEOUT_MS,
} as const satisfies PoolConfig;

const LIMITER_SESSION = {
  application_name: APPLICATION_NAME,
  options: SESSION_TIME_ZONE,
  connectionTimeoutMillis: LIMITER_CONNECT_TIMEOUT_MS,
  statement_timeout: LIMITER_STATEMENT_TIMEOUT_MS,
  query_timeout: LIMITER_QUERY_TIMEOUT_MS,
} as const satisfies PoolConfig;

type PoolName = 'main' | 'limiter' | 'admin';

function createPool(
  databaseUrl: string,
  name: PoolName,
  logger: Logger,
  settings: PoolConfig,
): Pool {
  const pool = new Pool({ connectionString: databaseUrl, ...settings });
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
    ...MAIN_SESSION,
    max: MAIN_MAX_CONNECTIONS,
  });
  const limiter = createPool(databaseUrl, 'limiter', logger, {
    ...LIMITER_SESSION,
    max: LIMITER_MAX_CONNECTIONS,
  });
  return {
    main,
    limiter,
    end: async () => {
      await Promise.all([main.end(), limiter.end()]);
    },
  };
}

/** A few staff share it, and a publish holds a connection only for its one short transaction. */
const ADMIN_MAX_CONNECTIONS = 4;

/** The admin endpoints' pool, as the admin role (ADR 0111), with the main pool's session. */
export function createAdminPool(adminDatabaseUrl: string, logger: Logger): Pool {
  return createPool(adminDatabaseUrl, 'admin', logger, {
    ...MAIN_SESSION,
    max: ADMIN_MAX_CONNECTIONS,
  });
}

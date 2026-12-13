import type { Pool, PoolClient } from 'pg';
import { ConfigError } from '../env.ts';
import type { Logger } from '../observability/log.ts';
import { LATE, within } from '../within.ts';
import { dbErrorFields } from './errors.ts';

// The API refuses to start as a role that can change the schema (D2, BE-02). Migrations run as
// the owner; the API's role holds only what they grant it, so a bug or an injected statement
// cannot alter, drop or truncate a table, nor put a trigger or a foreign key on one.

/** A schema outside Postgres's own: `pg_*` names are reserved for the system. */
const USER_SCHEMA = `n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'`;

/**
 * True when the session's login (`session_user`) or its current role (`current_user`), or any
 * role either is a member of, could change the schema. Both, because a login whose `role` setting
 * makes `current_user` a harmless role can `RESET ROLE` back to itself. Every
 * test is made on each such role `r` itself, because a member that does not inherit (`NOINHERIT`,
 * or a grant `WITH INHERIT FALSE`) can still `SET ROLE r`, and the `has_*_privilege` functions
 * count only inherited rights. A role can change the schema when it is a superuser or can create
 * roles or databases or bypass row security; when it may create in the database or in a schema
 * outside the system's; or when it owns such a schema, or a relation, a function or a type in
 * one: an owner can drop a schema or a relation, replace a function that a default or trigger
 * calls, and `DROP TYPE … CASCADE`, which takes the columns of that type with it; or when it
 * holds `TRUNCATE`, `TRIGGER` or `REFERENCES` on a relation in such a schema, which empty a table,
 * run its own code on every write, or pin a table with a foreign key. Of the types,
 * only those a role makes on its own count (an enum, a domain, a range, a multirange, a
 * free-standing composite): a table's row type and every array type follow an owner already
 * judged above.
 */
const CAN_CHANGE_SCHEMA = `
  SELECT EXISTS (
    SELECT FROM pg_catalog.pg_roles r
     WHERE (pg_catalog.pg_has_role(session_user, r.oid, 'MEMBER')
            OR pg_catalog.pg_has_role(current_user, r.oid, 'MEMBER'))
       AND (
         r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolbypassrls
         OR pg_catalog.has_database_privilege(r.oid, current_database(), 'CREATE')
         OR EXISTS (
           SELECT FROM pg_catalog.pg_namespace n
            WHERE ${USER_SCHEMA}
              AND (n.nspowner = r.oid OR pg_catalog.has_schema_privilege(r.oid, n.oid, 'CREATE'))
         )
         OR EXISTS (
           SELECT FROM pg_catalog.pg_class c
             JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
            WHERE ${USER_SCHEMA} AND c.relowner = r.oid
         )
         OR EXISTS (
           SELECT FROM pg_catalog.pg_class c
             JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
            WHERE ${USER_SCHEMA} AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
              AND (pg_catalog.has_table_privilege(r.oid, c.oid, 'TRUNCATE')
                OR pg_catalog.has_table_privilege(r.oid, c.oid, 'TRIGGER')
                OR pg_catalog.has_table_privilege(r.oid, c.oid, 'REFERENCES'))
         )
         OR EXISTS (
           SELECT FROM pg_catalog.pg_proc p
             JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
            WHERE ${USER_SCHEMA} AND p.proowner = r.oid
         )
         OR EXISTS (
           SELECT FROM pg_catalog.pg_type t
             JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
             LEFT JOIN pg_catalog.pg_class tc ON tc.oid = t.typrelid
            WHERE ${USER_SCHEMA} AND t.typowner = r.oid
              AND (t.typtype IN ('e', 'd', 'r', 'm') OR (t.typtype = 'c' AND tc.relkind = 'c'))
         )
       )
  ) AS can_change_schema`;

/**
 * The connection failures that mean the database is out of reach, and so are answered
 * `'unreachable'` rather than thrown: Node's network errors, and pg-pool's own connect timeout.
 * DNS failures are among them because a name server's outage is the database being unreachable,
 * and `/health` stays independent of the database (ADR 0079). Everything else is a
 * misconfiguration and is thrown: a TLS failure, a refused password, a missing database.
 */
const UNREACHABLE_CODES: ReadonlySet<string> = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
]);
/**
 * pg-pool's errors when its `connectionTimeoutMillis` passes, by their exact text, since neither
 * carries a code (pg-pool 3.14). The first ends a new connection that the server has not
 * answered in time, the start-up case: an empty pool and a host that does not answer. The second
 * ends a wait in the queue of a pool whose every connection is in use.
 */
const POOL_CONNECT_TIMEOUTS: ReadonlySet<string> = new Set([
  'Connection terminated due to connection timeout',
  'timeout exceeded when trying to connect',
]);

/**
 * A server that answers but is not ready (ADR 0079): shutting down (`57P01`, `57P02`), starting up
 * (`57P03`), or out of connections or resources (class `53`). At start the API rides these out
 * like an outage; a refused password (`28P01`), a role it may not use (`28000`) or a missing
 * database (`3D000`) are misconfigurations, and stop it.
 */
function isNotReady(error: unknown): boolean {
  const sqlstate = dbErrorFields(error)?.sqlstate;
  return (
    sqlstate !== undefined &&
    (['57P01', '57P02', '57P03'].includes(sqlstate) || sqlstate.startsWith('53'))
  );
}

function isUnreachable(error: unknown): boolean {
  if (!(error instanceof Error) || dbErrorFields(error) !== undefined) return false;
  const code = (error as { code?: unknown }).code;
  if (typeof code === 'string') return UNREACHABLE_CODES.has(code);
  return POOL_CONNECT_TIMEOUTS.has(error.message);
}

/** What one role check answers when it does not throw. */
export type RoleCheckAnswer = 'ok' | 'unreachable';

/**
 * `'ok'` when the pool's role cannot change the schema, `'unreachable'` when the check got no
 * answer within `timeoutMs`, from connecting to the query's reply: an unreachable database does
 * not stop the API, whose `/health` does not depend on it (ADR 0079). The whole check runs under
 * this one timer, so a connection that goes silent after it is made answers `'unreachable'` too,
 * and is released with an error, so pg-pool closes it rather than handing it out again with its
 * query still waiting. A pool with every connection in use also answers `'unreachable'`: harmless
 * at start, when the pool is empty. Throws `ConfigError` when the role can change the schema, and
 * any other failure as it is.
 */
export async function checkApplicationRole(
  pool: Pool,
  timeoutMs: number,
  variable: 'DATABASE_URL' | 'ADMIN_DATABASE_URL' = 'DATABASE_URL',
): Promise<RoleCheckAnswer> {
  let client: PoolClient | undefined;
  let released = false;
  // An object, so the check's closure reads what the timer's branch below has set.
  const answered = { late: false };
  const release = (error?: Error): void => {
    if (client === undefined || released) return;
    released = true;
    client.release(error);
  };
  const checking = (async (): Promise<RoleCheckAnswer> => {
    client = await pool.connect();
    // A connection that arrives after the timer goes back to the pool unused.
    if (answered.late) {
      release();
      return 'unreachable';
    }
    const result = await client.query<{ can_change_schema: boolean }>(CAN_CHANGE_SCHEMA);
    release();
    if (result.rows[0]?.can_change_schema !== false) {
      throw new ConfigError(
        `${variable} connects as a role that can change the schema. The API must connect as a role that holds only what migrations grant it (D2).`,
      );
    }
    return 'ok';
  })();
  try {
    const answer = await within(checking, timeoutMs);
    if (answer !== LATE) return answer;
    answered.late = true;
    release(new Error('The role check got no answer in time.'));
    // What the late check settles to is not wanted, its rejection included.
    checking.catch(() => undefined);
    return 'unreachable';
  } catch (error) {
    release(error instanceof Error ? error : new Error('The role check failed.'));
    if (isUnreachable(error)) return 'unreachable';
    throw error;
  }
}

/** How long the API waits to check the role again after finding the database unreachable. */
export const ROLE_RECHECK_MS = 30_000;

export interface RoleCheckSchedule {
  /** One check: `checkApplicationRole` on the main pool. */
  readonly check: () => Promise<RoleCheckAnswer>;
  readonly logger: Logger;
  /** Runs `run` once after `ms`. The API passes an unref'd timer, so it never keeps Node up. */
  readonly after: (ms: number, run: () => void) => void;
  /** Begins the API's graceful stop, which then exits with `code`: a refused role found late. */
  readonly stop: (code: number) => void;
  /** True once the API's stop has begun, by a signal or by `stop`. */
  readonly stopping: () => boolean;
  /** What the log lines call the role. Left out, `database role`. */
  readonly label?: string;
}

/**
 * The role check at start (D2). A refusal at start is thrown, so the API never listens. An
 * unreachable database does not stop it (ADR 0079), nor one that answers that it is not ready
 * (`isNotReady`): the check is tried again every
 * `ROLE_RECHECK_MS`, one try at a time, until it answers or the stop begins. On a later try only a
 * refused role ends the process, through the graceful stop with code 1. Any other failure, such
 * as a server still starting up (`57P03`), is logged by its SQLSTATE and tried again: a database
 * that is coming back must not end machines that are serving.
 */
export async function checkRoleAtStart(schedule: RoleCheckSchedule): Promise<void> {
  const { check, logger, after, stop, stopping, label = 'database role' } = schedule;
  let answer: RoleCheckAnswer | 'not ready';
  try {
    answer = await check();
  } catch (error) {
    if (!isNotReady(error)) throw error;
    answer = 'not ready';
    logger.info(`${label}: not checked, database not ready`, {
      sqlstate: dbErrorFields(error)?.sqlstate,
    });
  }
  if (answer === 'ok') {
    logger.info(`${label}: checked`);
    return;
  }
  if (answer === 'unreachable') logger.info(`${label}: not checked, database unreachable`);
  const later = (): void => {
    if (!stopping()) after(ROLE_RECHECK_MS, retry);
  };
  const retry = (): void => {
    if (stopping()) return;
    check()
      .then(
        (answer) => {
          if (answer === 'ok') logger.info(`${label}: checked`);
          else later();
        },
        (error: unknown) => {
          if (error instanceof ConfigError) {
            // The stop comes first in effect: a logger that throws must not leave the API serving
            // under a refused role. The refusal's text names the setting, never a value.
            try {
              logger.error(error.message);
            } finally {
              stop(1);
            }
            return;
          }
          later();
          logger.warn(`${label}: check failed, will try again`, {
            sqlstate: dbErrorFields(error)?.sqlstate,
          });
        },
      )
      // A logger that throws must not leave a rejection that nothing handles.
      .catch(() => undefined);
  };
  later();
}

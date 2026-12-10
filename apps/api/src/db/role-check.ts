import type { Pool, PoolClient } from 'pg';
import { ConfigError } from '../env.ts';

// The API refuses to start as a role that can change the schema (D2, BE-02). Migrations run as
// the owner; the API's role holds only what they grant it, so a bug or an injected statement
// cannot alter, drop or truncate a table.

/**
 * True when the session's role, or any role it is a member of, could change the schema: a
 * superuser or a role that can create roles or databases or bypass row security; one that may
 * create in the database or in any schema outside the system's; or one that owns a relation
 * outside them, which lets it alter or drop it. The `has_*_privilege` functions already count
 * privileges held through membership.
 */
const CAN_CHANGE_SCHEMA = `
  SELECT
    EXISTS (
      SELECT FROM pg_catalog.pg_roles r
       WHERE pg_catalog.pg_has_role(current_user, r.oid, 'MEMBER')
         AND (r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolbypassrls)
    )
    OR pg_catalog.has_database_privilege(current_database(), 'CREATE')
    OR EXISTS (
      SELECT FROM pg_catalog.pg_namespace n
       WHERE n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'
         AND pg_catalog.has_schema_privilege(n.oid, 'CREATE')
    )
    OR EXISTS (
      SELECT FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'
         AND pg_catalog.pg_has_role(current_user, c.relowner, 'USAGE')
    ) AS can_change_schema`;

/** A Postgres error code: the server answered, so the database is reachable. */
const SQLSTATE = /^[0-9A-Z]{5}$/;

function isServerAnswer(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && SQLSTATE.test(code);
}

/** A client within `timeoutMs`, or `undefined` when the connection is refused or does not come. */
async function connectWithin(pool: Pool, timeoutMs: number): Promise<PoolClient | undefined> {
  const connecting = pool.connect();
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => {
      resolve(undefined);
    }, timeoutMs);
  });
  try {
    const client = await Promise.race([connecting, late]);
    if (client === undefined) {
      // The connection may still come; it goes back to the pool unused.
      void connecting.then(
        (arrived) => {
          arrived.release();
        },
        () => undefined,
      );
    }
    return client;
  } catch (error) {
    // Wrong credentials or a missing database are the server's answer, not an outage.
    if (isServerAnswer(error)) throw error;
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * `'ok'` when the pool's role cannot change the schema, `'unreachable'` when no connection was
 * made within `timeoutMs`: an unreachable database does not stop the API, whose `/health` does
 * not depend on it (ADR 0079). Throws `ConfigError` when the role can change the schema, and any
 * other failure as it is.
 */
export async function checkApplicationRole(
  pool: Pool,
  timeoutMs: number,
): Promise<'ok' | 'unreachable'> {
  const client = await connectWithin(pool, timeoutMs);
  if (client === undefined) return 'unreachable';
  try {
    const result = await client.query<{ can_change_schema: boolean }>(CAN_CHANGE_SCHEMA);
    if (result.rows[0]?.can_change_schema !== false) {
      throw new ConfigError(
        'DATABASE_URL connects as a role that can change the schema. The API must connect as a role that holds only what migrations grant it (D2).',
      );
    }
    return 'ok';
  } finally {
    client.release();
  }
}

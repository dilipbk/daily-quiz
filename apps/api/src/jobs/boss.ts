import { PgBoss } from 'pg-boss';
import type { Pool } from '../db/pool.ts';

// pg-boss on the application's role (D8, ADR 0055, BE-02). Its schema is installed by our
// migration, pinned to this library's version, so pg-boss never runs DDL of its own: it checks
// the schema at start and throws when it is missing or older than it expects.

/** The schema the migration installs. */
export const PGBOSS_SCHEMA = 'pgboss';

/**
 * A PgBoss on `pool`, not yet started. Everything that needs ownership of its tables is off:
 * migrations, creating the schema and rebuilding its indexes. Queue statistics stay off too, since
 * keeping them needs partitions only the owner can create. Never create a queue with
 * `partition: true`: that is DDL.
 */
export function createBoss(pool: Pool): PgBoss {
  return new PgBoss({
    db: { executeSql: (text, values) => pool.query(text, values) },
    schema: PGBOSS_SCHEMA,
    migrate: false,
    createSchema: false,
    reindex: false,
    persistQueueStats: false,
  });
}

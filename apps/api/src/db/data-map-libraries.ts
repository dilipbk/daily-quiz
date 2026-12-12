import type { Grant } from './data-map.ts';

// The schemas a library owns whole, and the grants the application holds on each of their
// tables (D3, D8 of BE-02). The gate in data-map.ts names every table they hold.

/** What the application may do to one of a library's tables. */
export interface LibraryTable {
  readonly grants: readonly Grant[];
  /** Grants on single columns, by column. */
  readonly columnGrants?: Readonly<Record<string, readonly Grant[]>>;
}

/** A schema that a library owns whole: its tables need no column entries, but are named. */
export interface LibrarySchema {
  /** Why its columns are exempt from classing, written once. */
  readonly reason: string;
  /** Every table the library makes, by name, partitions included. Any other is a finding. */
  readonly tables: Readonly<Record<string, LibraryTable>>;
}

/**
 * Schemas a library owns, by name, each for a reason written here. Its tables' columns are the
 * library's and change with its version, so they are exempt from rule 1 (every column classed).
 * Its tables are named, so a table a migration of ours adds there is a finding, and their grants
 * are compared exactly, partitions' included.
 */
export const LIBRARY_SCHEMAS: Readonly<Record<string, LibrarySchema>> = {
  pgboss: {
    reason:
      "pg-boss's job queue (D8, ADR 0055): its tables are the pinned library's install plan, area ops, holding job payloads that the job tickets' own reviews cover",
    // By need, with src/jobs/boss.ts's options (the migration's grants block says why each), and
    // pgboss.io/install#runtime-roles: nothing on bam, four claim columns of version only.
    tables: {
      version: {
        grants: ['SELECT'],
        columnGrants: {
          cron_on: ['UPDATE'],
          flow_on: ['UPDATE'],
          reindex_on: ['UPDATE'],
          monitor_backoff_on: ['UPDATE'],
        },
      },
      queue: { grants: ['SELECT', 'INSERT', 'UPDATE'] },
      schedule: { grants: ['SELECT', 'INSERT', 'UPDATE'] },
      subscription: { grants: [] },
      bam: { grants: [] },
      job: { grants: ['SELECT', 'INSERT', 'UPDATE'] },
      job_common: { grants: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
      warning: { grants: [] },
      queue_stats: { grants: [] },
      job_dependency: { grants: ['SELECT', 'DELETE'] },
      instance: { grants: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
    },
  },
};

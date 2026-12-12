import { customType, integer, pgTable, primaryKey, timestamp } from 'drizzle-orm/pg-core';
import type { DataMap } from '../db/data-map.ts';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.

/** Postgres's `bytea`, read and written as a Buffer; drizzle-orm 0.45 has no builder for it. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
});

/** The limiter's counters (ADR 0094): one row per hashed key and window. */
export const rateLimitWindows = pgTable(
  'rate_limit_windows',
  {
    keyHash: bytea('key_hash').notNull(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    windowEnd: timestamp('window_end', { withTimezone: true }).notNull(),
    hits: integer('hits').notNull(),
  },
  (table) => [
    primaryKey({ name: 'rate_limit_windows_pkey', columns: [table.keyHash, table.windowStart] }),
  ],
);

/**
 * The table's entry in the data map (D3): operations' counters, worth a minute, that hold no key
 * as it is. `key_hash` is pseudonymised personal data, kept in this ops table by the exception in
 * PERSONAL_DATA_EXCEPTIONS (ADR 0092 decision 6). No row refers to a player, so account deletion
 * has nothing to follow here.
 */
export const dataMapEntries: DataMap = {
  'public.rate_limit_windows': {
    area: 'ops',
    kind: 'ephemeral',
    grants: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
    columns: {
      key_hash: {
        class: 'pseudonymised',
        reviewed:
          'an HMAC of an address or a player id and the window, under a key the database never holds; ended windows are swept as traffic comes, and an idle compute scale to zero is expected to empty the unlogged table, which staging must prove (ADR 0092 decision 6, ADR 0105); a dump leaves the rows out (scripts/dump.ts)',
      },
      window_start: 'none',
      window_end: 'none',
      hits: 'none',
    },
  },
};

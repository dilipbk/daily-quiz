import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { DataMap } from '../db/data-map.ts';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.
// The defaults are named here only so an insert may leave both columns out.
export const players = pgTable('players', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The table's entry in the data map (D3): a game table that holds nothing personal. A player's
 * id is the reference every other table's player_ref points at. Deleting an account deletes it.
 */
export const dataMapEntries: DataMap = {
  'public.players': {
    area: 'game',
    kind: 'state',
    grants: ['SELECT', 'INSERT'],
    columns: { id: 'player_ref', created_at: 'none' },
    onAccountDeletion: 'delete',
  },
};

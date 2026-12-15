import { sql } from 'drizzle-orm';
import { date, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import type { DataMap } from '../db/data-map.ts';
import { players } from '../players/tables.ts';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.
const at = (name: string) => timestamp(name, { withTimezone: true });

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id),
    source: text('source', { enum: ['global_daily'] }).notNull(),
    mode: text('mode', { enum: ['standard', 'relaxed', 'practice'] }).notNull(),
    localDate: date('local_date').notNull(),
    contentVersion: text('content_version').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [
    unique('sessions_player_source_date_key').on(table.playerId, table.source, table.localDate),
  ],
);

/** Game data keyed by the player, nothing personal. Deleting an account deletes its sessions. */
export const dataMapEntries: DataMap = {
  'public.sessions': {
    area: 'game',
    kind: 'state',
    grants: ['SELECT', 'INSERT'],
    columns: {
      id: 'none',
      player_id: 'player_ref',
      source: 'none',
      mode: 'none',
      local_date: 'none',
      content_version: 'none',
      created_at: 'none',
      expires_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
};

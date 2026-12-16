import { sql } from 'drizzle-orm';
import { date, index, integer, pgTable, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import type { DataMap } from '../db/data-map.ts';
import { players } from '../players/tables.ts';
import { sessions } from '../sessions/tables.ts';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.
const at = (name: string) => timestamp(name, { withTimezone: true });
const id = () =>
  uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`);
const playerId = () =>
  uuid('player_id')
    .notNull()
    .references(() => players.id);
const sessionId = () =>
  uuid('session_id')
    .notNull()
    .references(() => sessions.id);

export const xpEvents = pgTable(
  'xp_events',
  {
    id: id(),
    playerId: playerId(),
    sessionId: sessionId(),
    localDate: date('local_date').notNull(),
    amount: integer('amount').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    unique('xp_events_session_id_key').on(table.sessionId),
    index('xp_events_player_id_local_date_idx').on(table.playerId, table.localDate),
  ],
);

export const streakDays = pgTable(
  'streak_days',
  {
    id: id(),
    playerId: playerId(),
    localDate: date('local_date').notNull(),
    sessionId: sessionId(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    unique('streak_days_player_id_local_date_key').on(table.playerId, table.localDate),
    unique('streak_days_session_id_key').on(table.sessionId),
  ],
);

export const playerProgress = pgTable('player_progress', {
  playerId: playerId().primaryKey(),
  xpTotal: integer('xp_total').notNull(),
  bestStreak: integer('best_streak').notNull(),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

/** Game data keyed by the player, nothing personal. Deleting an account deletes it. */
export const dataMapEntries: DataMap = {
  'public.xp_events': {
    area: 'game',
    kind: 'ledger',
    grants: ['SELECT', 'INSERT'],
    columns: {
      id: 'none',
      player_id: 'player_ref',
      session_id: 'none',
      local_date: 'none',
      amount: 'none',
      created_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
  'public.streak_days': {
    area: 'game',
    kind: 'ledger',
    grants: ['SELECT', 'INSERT'],
    columns: {
      id: 'none',
      player_id: 'player_ref',
      local_date: 'none',
      session_id: 'none',
      created_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
  'public.player_progress': {
    area: 'game',
    kind: 'state',
    grants: ['SELECT', 'INSERT', 'UPDATE'],
    columns: {
      player_id: 'player_ref',
      xp_total: 'none',
      best_streak: 'none',
      updated_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
};

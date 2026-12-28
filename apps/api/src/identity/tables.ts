import { boolean, customType, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { DataMap } from '../db/data-map.ts';
import { players } from '../players/tables.ts';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.
// auth_users and auth_sessions are Better Auth's user and session models (ADR 0106): their
// property names are the library's field names, which its Drizzle adapter looks columns up by.

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

export const authUsers = pgTable('auth_users', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  name: text('name').notNull(),
  email: text('email').notNull().unique('auth_users_email_key'),
  emailVerified: boolean('email_verified').notNull(),
  image: text('image'),
  isAnonymous: boolean('is_anonymous').notNull(),
  playerId: uuid('player_id')
    .notNull()
    .unique('auth_users_player_id_key')
    .references(() => players.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    /** The token's SHA-256 in hex (ADR 0140): the name is the library's. */
    token: text('token').notNull().unique('auth_sessions_token_key'),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('auth_sessions_user_id_idx').on(table.userId),
    index('auth_sessions_expires_at_idx').on(table.expiresAt),
  ],
);

export const deviceCredentials = pgTable('device_credentials', {
  deviceId: text('device_id').primaryKey(),
  playerId: uuid('player_id')
    .notNull()
    .references(() => players.id),
  secretHash: bytea('secret_hash').notNull(),
  createdAt: createdAt(),
});

export const devices = pgTable('devices', {
  id: text('id')
    .primaryKey()
    .references(() => deviceCredentials.deviceId, { onDelete: 'cascade' }),
  playerId: uuid('player_id')
    .notNull()
    .references(() => players.id),
  platform: text('platform').notNull(),
  appVersion: text('app_version').notNull(),
  locale: text('locale').notNull(),
  timeZone: text('time_zone').notNull(),
  pushToken: text('push_token'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const profiles = pgTable('profiles', {
  playerId: uuid('player_id')
    .primaryKey()
    .references(() => players.id),
  dailyGoal: text('daily_goal').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const dataMapEntries: DataMap = {
  'public.auth_users': {
    area: 'identity',
    kind: 'state',
    grants: ['SELECT', 'INSERT'],
    columns: {
      id: 'none',
      name: 'personal',
      email: 'personal',
      email_verified: 'personal',
      image: 'personal',
      is_anonymous: 'none',
      player_id: 'player_ref',
      created_at: 'none',
      updated_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
  'public.auth_sessions': {
    area: 'identity',
    kind: 'state',
    grants: ['SELECT', 'INSERT', 'DELETE'],
    columns: {
      id: 'none',
      token: 'personal',
      user_id: 'none',
      expires_at: 'none',
      ip_address: 'personal',
      user_agent: 'personal',
      created_at: 'none',
      updated_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
  'public.device_credentials': {
    area: 'identity',
    kind: 'state',
    grants: ['SELECT', 'INSERT'],
    columns: {
      device_id: 'personal',
      player_id: 'player_ref',
      secret_hash: 'personal',
      created_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
  'public.devices': {
    area: 'device',
    kind: 'state',
    grants: ['SELECT', 'INSERT', 'UPDATE'],
    columns: {
      id: 'personal',
      player_id: 'player_ref',
      platform: 'none',
      app_version: 'none',
      locale: 'personal',
      time_zone: 'personal',
      push_token: 'personal',
      created_at: 'none',
      updated_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
  'public.profiles': {
    area: 'identity',
    kind: 'state',
    grants: ['SELECT', 'INSERT', 'UPDATE'],
    columns: {
      player_id: 'player_ref',
      daily_goal: 'none',
      created_at: 'none',
      updated_at: 'none',
    },
    onAccountDeletion: 'delete',
  },
};

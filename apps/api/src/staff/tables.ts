import {
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { DataMap } from '../db/data-map.ts';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.
// Only the admin role holds a grant on these tables (ADR 0111), so each entry below lists none
// for the application: `staff.db.test.ts` holds the admin role's.

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const at = (name: string) => timestamp(name, { withTimezone: true });

export const staff = pgTable('staff', {
  handle: text('handle').primaryKey(),
  role: text('role', { enum: ['reviewer', 'admin'] }).notNull(),
  passwordHash: text('password_hash'),
  createdAt: at('created_at').notNull().defaultNow(),
  disabledAt: at('disabled_at'),
});

export const staffSessions = pgTable(
  'staff_sessions',
  {
    tokenHash: bytea('token_hash').primaryKey(),
    handle: text('handle')
      .notNull()
      .references(() => staff.handle),
    expiresAt: at('expires_at').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [index('staff_sessions_handle_idx').on(table.handle)],
);

export const adminAuditLog = pgTable(
  'admin_audit_log',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    at: at('at').notNull().defaultNow(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    kind: text('kind'),
    itemId: text('item_id'),
    version: integer('version'),
    detail: jsonb('detail'),
  },
  (table) => [index('admin_audit_log_actor_at_idx').on(table.actor, table.at)],
);

const handle = {
  class: 'none',
  reviewed:
    'A staff handle, the pseudonym content files name a drafter by (ADR 0082). No player data.',
} as const;

export const dataMapEntries: DataMap = {
  'public.staff': {
    area: 'ops',
    kind: 'state',
    grants: [],
    columns: {
      handle,
      role: 'none',
      password_hash: {
        class: 'none',
        reviewed: 'A salted scrypt hash of a staff password (ADR 0111). No player data.',
      },
      created_at: 'none',
      disabled_at: 'none',
    },
  },
  'public.staff_sessions': {
    area: 'ops',
    kind: 'state',
    grants: [],
    columns: {
      token_hash: {
        class: 'none',
        reviewed: 'The SHA-256 of a staff session token (ADR 0111). No player data.',
      },
      handle,
      expires_at: 'none',
      created_at: 'none',
    },
  },
  'public.admin_audit_log': {
    area: 'ops',
    kind: 'state',
    grants: [],
    columns: {
      id: 'none',
      at: 'none',
      actor: handle,
      action: 'none',
      kind: 'none',
      item_id: 'none',
      version: 'none',
      detail: {
        class: 'none',
        reviewed:
          'What a staff action changed: a handle, a role, a reason, a version number (ADR 0111). Never a password, a token or player data.',
      },
    },
  },
};

import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.
// The defaults are named here only so an insert may leave both columns out.
export const players = pgTable('players', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

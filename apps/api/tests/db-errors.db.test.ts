import { pgTable, text } from 'drizzle-orm/pg-core';
import { Client } from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/db/client.ts';
import { dbErrorFields } from '../src/db/errors.ts';
import { useTestDatabase } from './db/harness.ts';

// A real Postgres error read by dbErrorFields (ADR 0099): the code and the names a migration
// wrote come through; the row, the SQL and its parameters, which Drizzle's wrapper quotes, do not.
const db = useTestDatabase();

const MARKER = 'do-not-log-c41e';

const scratchKeys = pgTable('scratch_keys', { key: text('key').primaryKey() });

beforeAll(async () => {
  const owner = new Client({ connectionString: db.ownerUrl });
  await owner.connect();
  try {
    await owner.query(
      `CREATE TABLE scratch_keys (key text CONSTRAINT scratch_keys_pkey PRIMARY KEY);
       GRANT SELECT, INSERT ON scratch_keys TO app_runtime;`,
    );
  } finally {
    await owner.end();
  }
});

describe('dbErrorFields on a real error', () => {
  it('a real unique violation gives 23505, the table and the constraint, and nothing of the row', async () => {
    const app = createDb(db.pool);
    await app.insert(scratchKeys).values({ key: MARKER });
    const error: unknown = await app
      .insert(scratchKeys)
      .values({ key: MARKER })
      .then(() => undefined)
      .catch((thrown: unknown) => thrown);

    // The premise: the wrapper's message holds the parameter, and pg's detail quotes the row.
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain(MARKER);
    expect(((error as Error).cause as { detail?: string }).detail).toContain(MARKER);

    const fields = dbErrorFields(error);
    expect(fields).toEqual({
      sqlstate: '23505',
      severity: 'ERROR',
      schema: 'public',
      table: 'scratch_keys',
      constraint: 'scratch_keys_pkey',
      routine: '_bt_check_unique',
    });
    expect(JSON.stringify(fields)).not.toContain(MARKER);
  });
});

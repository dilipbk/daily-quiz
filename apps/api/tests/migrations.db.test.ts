import { fileURLToPath } from 'node:url';
import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS_TABLE, runMigrate } from '../src/migrate.ts';
import { useTestDatabase } from './db/harness.ts';
import { moduleTables } from './db/tables.ts';

// Migrations are the schema's source and Drizzle's tables a typed view of it (ADR 0080, ADR
// 0091). These tests hold the two together and prove a release's migrate step is safe to repeat.
const db = useTestDatabase();

const migrations = fileURLToPath(new URL('../migrations', import.meta.url));

/** The schema pg-boss makes for itself (ADR 0055): its tables are its own, not a module's. */
const PGBOSS_SCHEMA = 'pgboss';

interface Column {
  readonly table: string;
  readonly column: string;
  readonly type: string;
  readonly notNull: boolean;
}

async function asOwner<T extends object>(sql: string): Promise<T[]> {
  const client = new Client({ connectionString: db.ownerUrl });
  await client.connect();
  try {
    return (await client.query<T>(sql)).rows;
  } finally {
    await client.end();
  }
}

/** `schema.table`, with `public` for a table that names no schema. */
function qualified(schema: string | undefined, table: string): string {
  return `${schema ?? 'public'}.${table}`;
}

function drizzleColumns(): Column[] {
  return moduleTables
    .flatMap((exports) => Object.values(exports))
    .filter((value): value is PgTable => is(value, PgTable))
    .flatMap((table) => {
      const config = getTableConfig(table);
      return config.columns.map((column) => ({
        table: qualified(config.schema, config.name),
        column: column.name,
        type: column.getSQLType(),
        notNull: column.notNull,
      }));
    });
}

function byName(a: Column, b: Column): number {
  return `${a.table}.${a.column}`.localeCompare(`${b.table}.${b.column}`);
}

describe('migrations', () => {
  it('a second migrate run applies nothing', async () => {
    const count = async () =>
      (await asOwner<{ n: number }>(`SELECT count(*)::int AS n FROM ${MIGRATIONS_TABLE}`))[0]?.n;
    const before = await count();
    const lines: string[] = [];

    const code = await runMigrate({
      env: { MIGRATION_DATABASE_URL: db.ownerUrl },
      dir: migrations,
      log: (line) => lines.push(line),
    });

    expect(code).toBe(0);
    expect(lines).toContain('migrate done: 0 applied');
    expect(await count()).toBe(before);
    expect(before).toBeGreaterThan(0);
  });

  it('every Drizzle table matches the migrated schema', async () => {
    const declared = drizzleColumns().sort(byName);
    // The exact type as Postgres prints it, the way Drizzle names it: `uuid`,
    // `timestamp with time zone`, `character varying(20)`.
    const migrated = (
      await asOwner<Column>(
        `SELECT n.nspname || '.' || c.relname AS table,
                a.attname AS column,
                pg_catalog.format_type(a.atttypid, a.atttypmod) AS type,
                a.attnotnull AS "notNull"
           FROM pg_catalog.pg_class c
           JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
           JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
          WHERE c.relkind IN ('r', 'p')
            AND n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'`,
      )
    ).sort(byName);

    const declaredTables = new Set(declared.map((column) => column.table));
    const undeclared = migrated.filter(
      (column) =>
        !declaredTables.has(column.table) &&
        column.table !== qualified('public', MIGRATIONS_TABLE) &&
        !column.table.startsWith(`${PGBOSS_SCHEMA}.`),
    );
    expect(undeclared).toEqual([]);

    expect(declaredTables.size).toBeGreaterThan(0);
    expect(migrated.filter((column) => declaredTables.has(column.table))).toEqual(declared);
  });
});

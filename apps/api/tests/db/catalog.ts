import { Client } from 'pg';
import type { CatalogConstraint, CatalogSnapshot } from '../../src/db/data-map.ts';

// The database as the data map's gate sees it (D3, BE-02), read from Postgres's own catalog as
// the owner. Every schema but the system's is read, so a table pg-boss or a later ticket makes in
// a schema of its own is held to the map too.

/** Schemas Postgres keeps for itself. */
const OUTSIDE_SYSTEM = `n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'`;

/**
 * The roles whose grants reach the application: app_runtime, which migrations grant to, app_api
 * itself, and PUBLIC (grantee 0). A grant to any of them is something the API can do.
 */
const REACHES_THE_APP = `(g.grantee = 0 OR g.grantee IN (
  SELECT oid FROM pg_catalog.pg_roles WHERE pg_catalog.pg_has_role('app_api', oid, 'MEMBER')))`;

/** Tables, views and foreign tables; a partition is its parent's. */
const TABLES = `
  SELECT n.nspname || '.' || c.relname AS table, a.attname AS column, t.typname AS type
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_catalog.pg_attribute a
      ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN pg_catalog.pg_type t ON t.oid = a.atttypid
   WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f') AND NOT c.relispartition AND ${OUTSIDE_SYSTEM}
   ORDER BY 1, a.attnum`;

const TABLE_GRANTS = `
  SELECT DISTINCT n.nspname || '.' || c.relname AS table, g.privilege_type AS grant
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) g
   WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f') AND ${OUTSIDE_SYSTEM} AND ${REACHES_THE_APP}
   ORDER BY 1, 2`;

/** Grants on single columns live on the attribute, apart from the table's. */
const COLUMN_GRANTS = `
  SELECT DISTINCT n.nspname || '.' || c.relname AS table, a.attname AS column,
         g.privilege_type AS grant
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) g
   WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f') AND ${OUTSIDE_SYSTEM} AND ${REACHES_THE_APP}
   ORDER BY 1, 2, 3`;

/**
 * Constraints, and unique indexes that back none: an index built concurrently on an existing
 * table (ADR 0080) holds a natural key without being a constraint.
 */
const CONSTRAINTS = `
  SELECT n.nspname || '.' || c.relname AS table, k.conname AS name,
         CASE k.contype WHEN 'p' THEN 'primary' WHEN 'u' THEN 'unique'
                        WHEN 'c' THEN 'check' ELSE 'foreign' END AS kind,
         ARRAY(SELECT a.attname FROM unnest(k.conkey) WITH ORDINALITY AS u(attnum, ord)
                 JOIN pg_catalog.pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = u.attnum
                ORDER BY u.ord)::text[] AS columns,
         fn.nspname || '.' || fc.relname AS ref_table
    FROM pg_catalog.pg_constraint k
    JOIN pg_catalog.pg_class c ON c.oid = k.conrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_catalog.pg_class fc ON fc.oid = k.confrelid
    LEFT JOIN pg_catalog.pg_namespace fn ON fn.oid = fc.relnamespace
   WHERE k.contype IN ('p', 'u', 'c', 'f') AND ${OUTSIDE_SYSTEM}
  UNION ALL
  SELECT n.nspname || '.' || c.relname, i.relname, 'unique',
         ARRAY(SELECT a.attname FROM unnest(x.indkey) WITH ORDINALITY AS u(attnum, ord)
                 JOIN pg_catalog.pg_attribute a ON a.attrelid = x.indrelid AND a.attnum = u.attnum
                ORDER BY u.ord)::text[],
         NULL
    FROM pg_catalog.pg_index x
    JOIN pg_catalog.pg_class i ON i.oid = x.indexrelid
    JOIN pg_catalog.pg_class c ON c.oid = x.indrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
   WHERE x.indisunique AND ${OUTSIDE_SYSTEM}
     AND NOT EXISTS (SELECT FROM pg_catalog.pg_constraint k
                      WHERE k.conindid = x.indexrelid AND k.conrelid = x.indrelid)
   ORDER BY 1, 2`;

interface MutableTable {
  columns: Record<string, string>;
  grants: string[];
  columnGrants: Record<string, string[]>;
  constraints: CatalogConstraint[];
}

/** Reads the snapshot `checkDataMap` checks, connecting as the database's owner. */
export async function readCatalog(ownerUrl: string): Promise<CatalogSnapshot> {
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    const tables: Record<string, MutableTable> = {};
    const at = (name: string): MutableTable => {
      tables[name] ??= { columns: {}, grants: [], columnGrants: {}, constraints: [] };
      return tables[name];
    };

    const columns = await client.query<{ table: string; column: string | null; type: string }>(
      TABLES,
    );
    for (const row of columns.rows) {
      const table = at(row.table);
      if (row.column !== null) table.columns[row.column] = row.type;
    }
    const grants = await client.query<{ table: string; grant: string }>(TABLE_GRANTS);
    for (const row of grants.rows) tables[row.table]?.grants.push(row.grant);
    const columnGrants = await client.query<{ table: string; column: string; grant: string }>(
      COLUMN_GRANTS,
    );
    for (const row of columnGrants.rows) {
      const table = tables[row.table];
      if (table !== undefined) (table.columnGrants[row.column] ??= []).push(row.grant);
    }
    const constraints = await client.query<{
      table: string;
      name: string;
      kind: CatalogConstraint['kind'];
      columns: string[];
      ref_table: string | null;
    }>(CONSTRAINTS);
    for (const row of constraints.rows) {
      tables[row.table]?.constraints.push({
        name: row.name,
        kind: row.kind,
        columns: row.columns,
        ...(row.ref_table === null ? {} : { references: row.ref_table }),
      });
    }
    return { tables };
  } finally {
    await client.end();
  }
}

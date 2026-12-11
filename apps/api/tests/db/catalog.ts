import { Client } from 'pg';
import type { CatalogColumn, CatalogConstraint, CatalogSnapshot } from '../../src/db/data-map.ts';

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

/** Tables, views and foreign tables, with each column's type oid; a partition is its parent's. */
const TABLES = `
  SELECT n.nspname || '.' || c.relname AS table, a.attname AS column, a.atttypid AS type_oid
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_catalog.pg_attribute a
      ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
   WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f') AND NOT c.relispartition AND ${OUTSIDE_SYSTEM}
   ORDER BY 1, a.attnum`;

/** Every type, to follow a domain to its base type and an array to its element (I2). */
const TYPES = `
  SELECT oid, typname AS name, typtype AS kind, typbasetype AS base, typelem AS element,
         typcategory AS category, typrelid AS relation
    FROM pg_catalog.pg_type`;

/** The fields of every composite type outside the system's schemas, a table's row type included. */
const FIELDS = `
  SELECT a.attrelid AS relation, a.atttypid AS type_oid
    FROM pg_catalog.pg_attribute a
    JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
   WHERE a.attnum > 0 AND NOT a.attisdropped AND ${OUTSIDE_SYSTEM}`;

/** A relation's name, or for a partition its root table's, so its grants are held to that entry. */
const ROOT_NAME = `CASE WHEN c.relispartition
    THEN (SELECT rn.nspname || '.' || r.relname
            FROM pg_catalog.pg_class r
            JOIN pg_catalog.pg_namespace rn ON rn.oid = r.relnamespace
           WHERE r.oid = pg_catalog.pg_partition_root(c.oid))
    ELSE n.nspname || '.' || c.relname END`;

/** Grants on a table, or on a partition under the name of its root table (M7). */
const TABLE_GRANTS = `
  SELECT DISTINCT
         ${ROOT_NAME} AS table,
         CASE WHEN c.relispartition THEN n.nspname || '.' || c.relname END AS partition,
         g.privilege_type AS grant
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) g
   WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f') AND ${OUTSIDE_SYSTEM} AND ${REACHES_THE_APP}
   ORDER BY 1, 2, 3`;

/** Grants on single columns live on the attribute, apart from the table's; a partition's too. */
const COLUMN_GRANTS = `
  SELECT DISTINCT ${ROOT_NAME} AS table,
         CASE WHEN c.relispartition THEN n.nspname || '.' || c.relname END AS partition,
         a.attname AS column, g.privilege_type AS grant
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) g
   WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f') AND ${OUTSIDE_SYSTEM} AND ${REACHES_THE_APP}
   ORDER BY 1, 2, 3, 4`;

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
         fn.nspname || '.' || fc.relname AS ref_table,
         ARRAY(SELECT a.attname FROM unnest(k.confkey) WITH ORDINALITY AS u(attnum, ord)
                 JOIN pg_catalog.pg_attribute a ON a.attrelid = k.confrelid AND a.attnum = u.attnum
                ORDER BY u.ord)::text[] AS ref_columns,
         false AS partial, false AS expression
    FROM pg_catalog.pg_constraint k
    JOIN pg_catalog.pg_class c ON c.oid = k.conrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_catalog.pg_class fc ON fc.oid = k.confrelid
    LEFT JOIN pg_catalog.pg_namespace fn ON fn.oid = fc.relnamespace
   WHERE k.contype IN ('p', 'u', 'c', 'f') AND k.conparentid = 0 AND ${OUTSIDE_SYSTEM}
  UNION ALL
  SELECT n.nspname || '.' || c.relname, i.relname, 'unique',
         ARRAY(SELECT a.attname FROM unnest(x.indkey) WITH ORDINALITY AS u(attnum, ord)
                 JOIN pg_catalog.pg_attribute a ON a.attrelid = x.indrelid AND a.attnum = u.attnum
                WHERE u.ord <= x.indnkeyatts
                ORDER BY u.ord)::text[],
         NULL, NULL,
         x.indpred IS NOT NULL, EXISTS (SELECT FROM unnest(x.indkey) WITH ORDINALITY AS u(attnum, ord)
                 WHERE u.ord <= x.indnkeyatts AND u.attnum = 0)
    FROM pg_catalog.pg_index x
    JOIN pg_catalog.pg_class i ON i.oid = x.indexrelid
    JOIN pg_catalog.pg_class c ON c.oid = x.indrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
   WHERE x.indisunique AND ${OUTSIDE_SYSTEM}
     AND NOT EXISTS (SELECT FROM pg_catalog.pg_constraint k
                      WHERE k.conindid = x.indexrelid AND k.conrelid = x.indrelid)
   ORDER BY 1, 2`;

interface MutableTable {
  columns: Record<string, CatalogColumn>;
  grants: string[];
  columnGrants: Record<string, string[]>;
  partitionGrants: Record<string, string[]>;
  partitionColumnGrants: Record<string, Record<string, string[]>>;
  constraints: CatalogConstraint[];
}

interface TypeRow {
  readonly oid: number;
  readonly name: string;
  /** `d` a domain, `c` a composite. */
  readonly kind: string;
  readonly base: number;
  readonly element: number;
  /** `A` an array. */
  readonly category: string;
  readonly relation: number;
}

/** Follows a type through domains and arrays to its base, and into a composite's fields. */
function resolver(
  types: ReadonlyMap<number, TypeRow>,
  fields: ReadonlyMap<number, readonly number[]>,
): (oid: number) => CatalogColumn {
  const resolve = (oid: number, seen: ReadonlySet<number>): CatalogColumn => {
    const type = types.get(oid);
    if (type === undefined || seen.has(oid)) {
      return { type: 'unknown', array: false, domain: false, composite: false, fieldTypes: [] };
    }
    const next = new Set([...seen, oid]);
    if (type.kind === 'd') return { ...resolve(type.base, next), domain: true };
    if (type.category === 'A' && type.element !== 0) {
      return { ...resolve(type.element, next), array: true };
    }
    if (type.kind === 'c') {
      const fieldTypes = (fields.get(type.relation) ?? []).flatMap((field) => {
        const resolved = resolve(field, next);
        return [resolved.type, ...resolved.fieldTypes];
      });
      return { type: type.name, array: false, domain: false, composite: true, fieldTypes };
    }
    return { type: type.name, array: false, domain: false, composite: false, fieldTypes: [] };
  };
  return (oid) => resolve(oid, new Set());
}

/** Reads the snapshot `checkDataMap` checks, connecting as the database's owner. */
export async function readCatalog(ownerUrl: string): Promise<CatalogSnapshot> {
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    const tables: Record<string, MutableTable> = {};
    const at = (name: string): MutableTable => {
      tables[name] ??= {
        columns: {},
        grants: [],
        columnGrants: {},
        partitionGrants: {},
        partitionColumnGrants: {},
        constraints: [],
      };
      return tables[name];
    };

    const typeRows = await client.query<TypeRow>(TYPES);
    const fieldRows = await client.query<{ relation: number; type_oid: number }>(FIELDS);
    const fields = new Map<number, number[]>();
    for (const row of fieldRows.rows) {
      const list = fields.get(row.relation) ?? [];
      list.push(row.type_oid);
      fields.set(row.relation, list);
    }
    const resolve = resolver(new Map(typeRows.rows.map((row) => [row.oid, row])), fields);

    const columns = await client.query<{
      table: string;
      column: string | null;
      type_oid: number | null;
    }>(TABLES);
    for (const row of columns.rows) {
      const table = at(row.table);
      if (row.column !== null && row.type_oid !== null) {
        table.columns[row.column] = resolve(row.type_oid);
      }
    }
    const grants = await client.query<{ table: string; partition: string | null; grant: string }>(
      TABLE_GRANTS,
    );
    for (const row of grants.rows) {
      const table = tables[row.table];
      if (table === undefined) continue;
      if (row.partition === null) table.grants.push(row.grant);
      else (table.partitionGrants[row.partition] ??= []).push(row.grant);
    }
    const columnGrants = await client.query<{
      table: string;
      partition: string | null;
      column: string;
      grant: string;
    }>(COLUMN_GRANTS);
    for (const row of columnGrants.rows) {
      const table = tables[row.table];
      if (table === undefined) continue;
      if (row.partition === null) {
        (table.columnGrants[row.column] ??= []).push(row.grant);
      } else {
        const partition = (table.partitionColumnGrants[row.partition] ??= {});
        (partition[row.column] ??= []).push(row.grant);
      }
    }
    const constraints = await client.query<{
      table: string;
      name: string;
      kind: CatalogConstraint['kind'];
      columns: string[];
      ref_table: string | null;
      ref_columns: string[] | null;
      partial: boolean;
      expression: boolean;
    }>(CONSTRAINTS);
    for (const row of constraints.rows) {
      tables[row.table]?.constraints.push({
        name: row.name,
        kind: row.kind,
        columns: row.columns,
        ...(row.ref_table === null
          ? {}
          : { references: row.ref_table, referencedColumns: row.ref_columns ?? [] }),
        ...(row.partial ? { partial: true } : {}),
        ...(row.expression ? { expression: true } : {}),
      });
    }
    return { tables };
  } finally {
    await client.end();
  }
}

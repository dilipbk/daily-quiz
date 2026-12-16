import { getTableConfig } from 'drizzle-orm/pg-core';
import { dataMapEntries as content } from '../content/tables.ts';
import { dataMapEntries as identity } from '../identity/tables.ts';
import { dataMapEntries as players, players as playersTable } from '../players/tables.ts';
import { dataMapEntries as progress } from '../progress/tables.ts';
import { dataMapEntries as rateLimit } from '../rate-limit/tables.ts';
import { dataMapEntries as sessions } from '../sessions/tables.ts';
import { dataMapEntries as staff } from '../staff/tables.ts';
import {
  CONTACT_OR_LOCATION_NAMES,
  CONTAINER_TYPES,
  LOCATION_TYPES,
  PERSONAL_NAMES,
  PERSONAL_TYPES,
  nameMatches,
  typeIn,
} from './data-map-heuristics.ts';
import { LIBRARY_SCHEMAS, type LibrarySchema, type LibraryTable } from './data-map-libraries.ts';

// The data map (D3, BE-02): every table the database holds, what part of the product it belongs
// to, what the application may do to it and what each column holds. Each module writes its
// tables' entries in its own `tables.ts`; this file merges them and holds the gate. A test runs
// the gate on the migrated database, so a later ticket cannot put an email address in a game
// table, or a location anywhere, without a test failing. BE-17's deletion job reads the same map.
// src/db imports a module's tables.ts for this one purpose (ADR 0091). The names and types that
// suggest personal data are in data-map-heuristics.ts, the libraries' schemas in
// data-map-libraries.ts; both take only types from here, so neither imports a module.

export type Area = 'identity' | 'device' | 'game' | 'content' | 'ops';
/**
 * `pseudonymised`: personal data that only a holder of a key kept outside the database can link
 * back to a person, such as a keyed hash of an address. Still personal data (GDPR Recital 26):
 * the gate holds it to identity and device tables like `personal`, but for a recorded exception.
 */
export type ColumnClass = 'personal' | 'pseudonymised' | 'player_ref' | 'none';
export type Grant = 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';

export interface TableEntry {
  readonly area: Area;
  readonly kind: 'state' | 'ledger' | 'ephemeral';
  readonly grants: readonly Grant[];
  /** A class alone, or a class with the written reason a reviewer accepted for it. */
  readonly columns: Readonly<
    Record<string, ColumnClass | { readonly class: ColumnClass; readonly reviewed: string }>
  >;
  /** Grants on single columns, by column. Any the database holds and this does not list is a finding. */
  readonly columnGrants?: Readonly<Record<string, readonly Grant[]>>;
  /** What deleting an account does to the table's rows. Required when a column is player_ref. */
  readonly onAccountDeletion?: 'delete' | 'keep';
}

/** Keyed by the schema-qualified table name, `public.players`. */
export type DataMap = Readonly<Record<string, TableEntry>>;

export interface DataMapSettings {
  /** The auth library's user table, schema-qualified. Unset, rule 5 waits. */
  readonly authUserTable?: string;
  /** Personal columns allowed outside identity and device tables; none when unset. */
  readonly personalDataExceptions?: readonly PersonalDataException[];
}

/** One personal column kept outside identity and device tables, and the record that allows it. */
export interface PersonalDataException {
  /** Schema-qualified. */
  readonly table: string;
  readonly column: string;
  /** The ADR decision and the owner's acceptance. */
  readonly decision: string;
}

/**
 * The only personal columns outside identity and device tables. Each is a decision recorded in an
 * ADR and accepted by the owner; a test pins this list, so adding one fails until both exist.
 * An entry that no longer matches such a column is a finding, so a stale one cannot linger.
 */
export const PERSONAL_DATA_EXCEPTIONS: readonly PersonalDataException[] = [
  {
    // The limiter's keyed hash of an address or a player id, per window: the database never
    // holds the key, and ended windows are swept as traffic comes (ADR 0094).
    table: 'public.rate_limit_windows',
    column: 'key_hash',
    decision: 'ADR 0092 decision 6, accepted by the owner 2026-12-11',
  },
];

export interface CatalogConstraint {
  readonly name: string;
  /** A unique index that backs no constraint counts as `unique`: it holds a natural key too. */
  readonly kind: 'primary' | 'unique' | 'check' | 'foreign';
  /** In key order. An expression in an index has no column, so it is left out. */
  readonly columns: readonly string[];
  /** The referenced table, schema-qualified, for a foreign key. */
  readonly references?: string;
  /** The referenced table's columns, in key order, for a foreign key. */
  readonly referencedColumns?: readonly string[];
  /** A unique index with a WHERE clause. */
  readonly partial?: boolean;
  /** A unique index on an expression. */
  readonly expression?: boolean;
}

/**
 * A column's type as the rules read it: through any domain to its base type and through an
 * array to its element, so `CREATE DOMAIN spot AS point` reads as `point`.
 */
export interface CatalogColumn {
  /** The base type's name: `text`, `int4`, `point`, or a composite type's own name. */
  readonly type: string;
  readonly array: boolean;
  readonly domain: boolean;
  readonly composite: boolean;
  /** For a composite, the base types of its fields, nested composites' fields included. */
  readonly fieldTypes: readonly string[];
}

export interface CatalogTable {
  readonly columns: Readonly<Record<string, CatalogColumn>>;
  /** What the application's role holds on the table, sorted. */
  readonly grants: readonly string[];
  /** What it holds on single columns, by column, sorted. */
  readonly columnGrants: Readonly<Record<string, readonly string[]>>;
  /** What it holds on each of the table's partitions, by partition, schema-qualified. */
  readonly partitionGrants: Readonly<Record<string, readonly string[]>>;
  /** What it holds on single columns of each partition, by partition, then column. */
  readonly partitionColumnGrants: Readonly<
    Record<string, Readonly<Record<string, readonly string[]>>>
  >;
  readonly constraints: readonly CatalogConstraint[];
}

/** The database as the gate sees it: every table outside the system's schemas. */
export interface CatalogSnapshot {
  readonly tables: Readonly<Record<string, CatalogTable>>;
}

/**
 * Tables with no entry, each for a reason written here once. The application holds no grant on
 * any of them, and the gate still reports one if it appears.
 */
export const UNMAPPED_TABLES: Readonly<Record<string, string>> = {
  'public.pgmigrations': "node-pg-migrate's history of applied migrations, read only by migrate",
};

/** The table every player reference points at, and its key, read from the players module's table. */
const { PLAYERS_TABLE, PLAYERS_KEY } = ((): { PLAYERS_TABLE: string; PLAYERS_KEY: string } => {
  const config = getTableConfig(playersTable);
  const key = config.columns.find((column) => column.primary)?.name;
  if (key === undefined) throw new Error('The players table has no primary key column.');
  return { PLAYERS_TABLE: `${config.schema ?? 'public'}.${config.name}`, PLAYERS_KEY: key };
})();

const PERSONAL_AREAS: ReadonlySet<Area> = new Set(['identity', 'device']);
const PERSONAL_CLASSES: ReadonlySet<ColumnClass | undefined> = new Set([
  'personal',
  'pseudonymised',
]);
const LEDGER_FORBIDDEN: readonly string[] = ['UPDATE', 'DELETE', 'TRUNCATE'];

/** Every module's entries. A module that adds a `tables.ts` with tables adds its entries here. */
export const dataMap: DataMap = mergeDataMaps(
  content,
  identity,
  players,
  progress,
  rateLimit,
  sessions,
  staff,
);

/** The settings the gate runs with. */
export const dataMapSettings: DataMapSettings = {
  authUserTable: 'public.auth_users',
  personalDataExceptions: PERSONAL_DATA_EXCEPTIONS,
};

/** One map from the modules' entries; two entries for one table is a mistake, not an override. */
export function mergeDataMaps(...maps: readonly DataMap[]): DataMap {
  const merged: Record<string, TableEntry> = {};
  for (const map of maps) {
    for (const [name, entry] of Object.entries(map)) {
      if (name in merged) throw new Error(`${name} has two entries in the data map`);
      merged[name] = entry;
    }
  }
  return merged;
}

function sameColumns(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((column, i) => column === b[i]);
}

function listed(grants: readonly string[]): string {
  return grants.length === 0 ? 'nothing' : [...new Set(grants)].sort().join(', ');
}

function classOf(value: TableEntry['columns'][string] | undefined): {
  cls: ColumnClass | undefined;
  reviewed: boolean;
} {
  if (value === undefined) return { cls: undefined, reviewed: false };
  if (typeof value === 'string') return { cls: value, reviewed: false };
  return { cls: value.class, reviewed: value.reviewed.trim() !== '' };
}

function checkPartitionGrants(
  name: string,
  table: CatalogTable,
  allowed: readonly string[],
  allowedOnColumns: Readonly<Record<string, readonly string[]>> = {},
): string[] {
  const findings: string[] = [];
  for (const [partition, columns] of Object.entries(table.partitionColumnGrants)) {
    for (const [column, grants] of Object.entries(columns)) {
      const extra = grants.filter((grant) => !(allowedOnColumns[column] ?? []).includes(grant));
      if (extra.length > 0) {
        findings.push(
          `${partition}.${column} is a column of a partition of ${name} and grants the application ${listed(extra)} on the column, which its parent's entry does not list; revoke it`,
        );
      }
    }
  }
  for (const [partition, grants] of Object.entries(table.partitionGrants)) {
    const extra = grants.filter((grant) => !allowed.includes(grant));
    if (extra.length > 0) {
      findings.push(
        `${partition} is a partition of ${name} and grants the application ${listed(extra)}, which its parent's entry does not list; revoke it`,
      );
    }
  }
  return findings;
}

function checkUnmapped(name: string, table: CatalogTable): string[] {
  const findings: string[] = [...checkPartitionGrants(name, table, [])];
  if (table.grants.length > 0) {
    findings.push(
      `${name} is outside the data map but grants the application ${listed(table.grants)}; revoke it`,
    );
  }
  for (const [column, grants] of Object.entries(table.columnGrants)) {
    findings.push(
      `${name}.${column} is outside the data map but grants the application ${listed(grants)} on the column; revoke it`,
    );
  }
  return findings;
}

function checkColumns(
  name: string,
  table: CatalogTable,
  entry: TableEntry,
  /** The exceptions for this table; each one used is added to `used`. */
  exceptions: readonly PersonalDataException[],
  used: Set<PersonalDataException>,
): string[] {
  const findings: string[] = [];
  for (const [column, type] of Object.entries(table.columns)) {
    const { cls, reviewed } = classOf(entry.columns[column]);
    const personal = PERSONAL_CLASSES.has(cls);
    const personalArea = PERSONAL_AREAS.has(entry.area);
    const at = `${name}.${column}`;
    if (cls === undefined) {
      findings.push(
        `${at} is in the database but not in its data map entry; class it personal, player_ref or none`,
      );
    }
    // Rule 2, the done-when, but for a recorded exception.
    if (personal && !personalArea) {
      const exception = exceptions.find((candidate) => candidate.column === column);
      if (exception === undefined) {
        findings.push(
          `${at} is classed ${String(cls)} in ${/^[aeiou]/.test(entry.area) ? 'an' : 'a'} ${entry.area} table; personal data belongs only in identity and device tables, so move the column or its table`,
        );
      } else {
        used.add(exception);
      }
    }
    // Rule 3, for every class but the personal ones: a column with no class is caught for its
    // name as well as for its missing entry, and a player_ref named `email` is still caught (I3).
    if (!personal && !reviewed) {
      const personalType = typeIn(type, PERSONAL_TYPES);
      const why = nameMatches(column, PERSONAL_NAMES)
        ? 'its name'
        : personalType !== undefined
          ? `its type ${personalType}`
          : undefined;
      if (why !== undefined) {
        const classed = cls === undefined ? 'has no class' : `is classed ${cls}`;
        findings.push(
          `${at} ${classed} but ${why} suggests personal data; class it personal or give a reviewed reason`,
        );
      }
    }
    // A column that may hold anything, outside the tables that may hold a person (I6).
    const container = type.composite ? type.type : typeIn(type, CONTAINER_TYPES);
    if (container !== undefined && !personalArea && !personal && !reviewed) {
      findings.push(
        `${at} is of type ${container}, which may hold anything; class it personal (in an identity or device table) or give a reviewed reason saying what it holds`,
      );
    }
    if (cls === 'player_ref') findings.push(...checkPlayerRefColumn(name, column, type, table));
    // Rule 4, PRIV-08: in any table, whatever its class or review.
    const locationType = typeIn(type, LOCATION_TYPES);
    const location = nameMatches(column, CONTACT_OR_LOCATION_NAMES)
      ? 'its name'
      : locationType !== undefined
        ? `its type ${locationType}`
        : undefined;
    if (location !== undefined) {
      findings.push(
        `${at} looks like a contact list or a precise location by ${location}; PRIV-08 allows neither in any table, so keep a two-letter region code instead`,
      );
    }
  }
  for (const column of Object.keys(entry.columns)) {
    if (!(column in table.columns)) {
      findings.push(
        `${name}.${column} is in the data map entry but not in the database; remove it from the entry`,
      );
    }
  }
  return findings;
}

/**
 * A player reference is a uuid, and either is `public.players.id` itself or has a foreign key of
 * its own to it (I3), so account deletion can follow it.
 */
function checkPlayerRefColumn(
  name: string,
  column: string,
  type: CatalogColumn,
  table: CatalogTable,
): string[] {
  const at = `${name}.${column}`;
  if (type.type !== 'uuid' || type.array || type.composite) {
    const shown = type.array ? `${type.type}[]` : type.type;
    return [`${at} is classed player_ref but is of type ${shown}; a player reference is a uuid`];
  }
  if (name === PLAYERS_TABLE && column === PLAYERS_KEY) return [];
  const referenced = table.constraints.some(
    (constraint) =>
      constraint.kind === 'foreign' &&
      constraint.references === PLAYERS_TABLE &&
      sameColumns(constraint.columns, [column]) &&
      sameColumns(constraint.referencedColumns ?? [], [PLAYERS_KEY]),
  );
  return referenced
    ? []
    : [
        `${at} is classed player_ref but has no foreign key to ${PLAYERS_TABLE} (${PLAYERS_KEY}); add one, or class the column otherwise`,
      ];
}

function checkGrants(name: string, table: CatalogTable, entry: TableEntry): string[] {
  const findings: string[] = [
    ...checkPartitionGrants(name, table, entry.grants, entry.columnGrants),
  ];
  if (listed(table.grants) !== listed(entry.grants)) {
    findings.push(
      `${name} grants the application ${listed(table.grants)} but its entry says ${listed(entry.grants)}; change the migration or the entry`,
    );
  }
  const columns = new Set([
    ...Object.keys(table.columnGrants),
    ...Object.keys(entry.columnGrants ?? {}),
  ]);
  for (const column of columns) {
    const actual = listed(table.columnGrants[column] ?? []);
    const expected = listed(entry.columnGrants?.[column] ?? []);
    if (actual !== expected) {
      findings.push(
        `${name}.${column} grants the application ${actual} on the column but its entry says ${expected}; change the migration or the entry`,
      );
    }
  }
  return findings;
}

function checkKind(name: string, table: CatalogTable, entry: TableEntry): string[] {
  if (entry.kind !== 'ledger') return [];
  const findings: string[] = [];
  const held = new Set<string>([...table.grants, ...entry.grants]);
  const forbidden = LEDGER_FORBIDDEN.filter((grant) => held.has(grant));
  if (forbidden.length > 0) {
    findings.push(
      `${name} is a ledger but the application may ${forbidden.join(', ')} it; a ledger is only appended to, so grant SELECT and INSERT alone`,
    );
  }
  // A natural key is whole: not partial, not on an expression, and not the primary key again.
  const primary = table.constraints.find((constraint) => constraint.kind === 'primary');
  const naturalKey = table.constraints.some(
    (constraint) =>
      constraint.kind === 'unique' &&
      constraint.partial !== true &&
      constraint.expression !== true &&
      !sameColumns([...constraint.columns].sort(), [...(primary?.columns ?? [])].sort()),
  );
  if (!naturalKey) {
    findings.push(
      `${name} is a ledger with no unique constraint besides its primary key; add a unique natural key so a retried write cannot append twice`,
    );
  }
  return findings;
}

function checkPlayerRef(name: string, entry: TableEntry): string[] {
  const refersToPlayer = Object.values(entry.columns).some(
    (value) => classOf(value).cls === 'player_ref',
  );
  if (!refersToPlayer || entry.onAccountDeletion !== undefined) return [];
  return [
    `${name} has a player_ref column but no onAccountDeletion rule; say whether deleting an account deletes or keeps its rows`,
  ];
}

function checkAuthReferences(
  name: string,
  table: CatalogTable,
  entry: TableEntry,
  settings: DataMapSettings,
): string[] {
  const auth = settings.authUserTable;
  if (auth === undefined || entry.area === 'identity') return [];
  return table.constraints
    .filter((constraint) => constraint.kind === 'foreign' && constraint.references === auth)
    .map(
      (constraint) =>
        `${name} has foreign key ${constraint.name} to the auth library's user table ${auth} from a ${entry.area} table; only identity tables may reference it, so reference players instead`,
    );
}

/** The library's schema that `name` (`schema.table`) is in, or `undefined`. */
function libraryOf(name: string): { schema: string; library: LibrarySchema } | undefined {
  const schema = name.split('.', 1)[0] ?? '';
  const library = Object.hasOwn(LIBRARY_SCHEMAS, schema) ? LIBRARY_SCHEMAS[schema] : undefined;
  return library === undefined ? undefined : { schema, library };
}

/** A table of a library's schema: named by the library, with exactly its listed grants. */
function checkLibraryTable(
  name: string,
  table: CatalogTable,
  schema: string,
  library: LibrarySchema,
): string[] {
  const listedTable = (qualified: string): LibraryTable | undefined => {
    const [inSchema = '', short = ''] = qualified.split('.', 2);
    return inSchema === schema && Object.hasOwn(library.tables, short)
      ? library.tables[short]
      : undefined;
  };
  const unlisted = (qualified: string): string =>
    `${qualified} is in the ${schema} schema, which belongs to a library, but is not one of its tables; list it in LIBRARY_SCHEMAS if the library made it, or move it to a schema with entries`;
  const own = listedTable(name);
  if (own === undefined) return [unlisted(name)];
  const entry: TableEntry = {
    area: 'ops',
    kind: 'state',
    grants: own.grants,
    columns: {},
    columnGrants: own.columnGrants ?? {},
  };
  const findings = checkGrants(
    name,
    { ...table, partitionGrants: {}, partitionColumnGrants: {} },
    entry,
  );
  // A partition is held to its own listing, which may differ from its parent's.
  const partitions = new Set([
    ...Object.keys(table.partitionGrants),
    ...Object.keys(table.partitionColumnGrants),
  ]);
  for (const partition of partitions) {
    const listing = listedTable(partition);
    if (listing === undefined) {
      findings.push(unlisted(partition));
      continue;
    }
    const actual = listed(table.partitionGrants[partition] ?? []);
    if (actual !== listed(listing.grants)) {
      findings.push(
        `${partition} is a partition of ${name} and grants the application ${actual} but its entry says ${listed(listing.grants)}; change the migration or the entry`,
      );
    }
    const columnGrants = table.partitionColumnGrants[partition] ?? {};
    const columns = new Set([
      ...Object.keys(columnGrants),
      ...Object.keys(listing.columnGrants ?? {}),
    ]);
    for (const column of columns) {
      const held = listed(columnGrants[column] ?? []);
      const expected = listed(listing.columnGrants?.[column] ?? []);
      if (held !== expected) {
        findings.push(
          `${partition}.${column} is a column of a partition of ${name} and grants the application ${held} on the column but its entry says ${expected}; change the migration or the entry`,
        );
      }
    }
  }
  return findings;
}

/**
 * The findings of D3's six rules, one sentence each naming the table, the column and the rule;
 * empty when the database and the map agree. Pure, so each rule is tested on a made-up catalog.
 */
export function checkDataMap(
  catalog: CatalogSnapshot,
  map: DataMap,
  settings: DataMapSettings = dataMapSettings,
): readonly string[] {
  const findings: string[] = [];
  const exceptions = settings.personalDataExceptions ?? [];
  const used = new Set<PersonalDataException>();
  for (const [name, table] of Object.entries(catalog.tables)) {
    const entry = map[name];
    const owner = entry === undefined ? libraryOf(name) : undefined;
    if (owner !== undefined) {
      findings.push(...checkLibraryTable(name, table, owner.schema, owner.library));
      continue;
    }
    if (entry === undefined) {
      if (name in UNMAPPED_TABLES) {
        findings.push(...checkUnmapped(name, table));
      } else {
        findings.push(
          `${name} is in the database but has no entry in the data map; add one to its module's tables.ts`,
        );
      }
      continue;
    }
    findings.push(
      ...checkColumns(
        name,
        table,
        entry,
        exceptions.filter((exception) => exception.table === name),
        used,
      ),
      ...checkGrants(name, table, entry),
      ...checkKind(name, table, entry),
      ...checkPlayerRef(name, entry),
      ...checkAuthReferences(name, table, entry, settings),
    );
  }
  for (const name of Object.keys(map)) {
    if (!(name in catalog.tables)) {
      findings.push(
        `${name} has an entry in the data map but no table in the database; remove the entry or add its migration`,
      );
    }
  }
  for (const exception of exceptions) {
    if (used.has(exception)) continue;
    const at = `${exception.table}.${exception.column}`;
    findings.push(
      exception.column in (catalog.tables[exception.table]?.columns ?? {})
        ? `${at} is listed in PERSONAL_DATA_EXCEPTIONS but is not personal data outside an identity or device table; remove the exception`
        : `${at} is listed in PERSONAL_DATA_EXCEPTIONS but no such column is in the database; remove the exception`,
    );
  }
  return findings;
}

import { dataMapEntries as players } from '../players/tables.ts';
import { dataMapEntries as rateLimit } from '../rate-limit/tables.ts';

// The data map (D3, BE-02): every table the database holds, what part of the product it belongs
// to, what the application may do to it and what each column holds. Each module writes its
// tables' entries in its own `tables.ts`; this file merges them and holds the gate. A test runs
// the gate on the migrated database, so a later ticket cannot put an email address in a game
// table, or a location anywhere, without a test failing. BE-17's deletion job reads the same map.
// src/db imports a module's tables.ts for this one purpose (ADR 0091).

export type Area = 'identity' | 'device' | 'game' | 'content' | 'ops';
export type ColumnClass = 'personal' | 'player_ref' | 'none';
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
  /** The auth library's user table, schema-qualified. BE-03 names it; until then rule 5 waits. */
  readonly authUserTable?: string;
}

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

/** What the application may do to one of a library's tables. */
export interface LibraryTable {
  readonly grants: readonly Grant[];
  /** Grants on single columns, by column. */
  readonly columnGrants?: Readonly<Record<string, readonly Grant[]>>;
}

/** A schema that a library owns whole: its tables need no column entries, but are named. */
export interface LibrarySchema {
  /** Why its columns are exempt from classing, written once. */
  readonly reason: string;
  /** Every table the library makes, by name, partitions included. Any other is a finding. */
  readonly tables: Readonly<Record<string, LibraryTable>>;
}

/**
 * Schemas a library owns, by name, each for a reason written here. Its tables' columns are the
 * library's and change with its version, so they are exempt from rule 1 (every column classed).
 * Its tables are named, so a table a migration of ours adds there is a finding, and their grants
 * are compared exactly, partitions' included.
 */
export const LIBRARY_SCHEMAS: Readonly<Record<string, LibrarySchema>> = {
  pgboss: {
    reason:
      "pg-boss's job queue (D8, ADR 0055): its tables are the pinned library's install plan, area ops, holding job payloads that the job tickets' own reviews cover",
    // By need, with src/jobs/boss.ts's options (the migration's grants block says why each), and
    // pgboss.io/install#runtime-roles: nothing on bam, four claim columns of version only.
    tables: {
      version: {
        grants: ['SELECT'],
        columnGrants: {
          cron_on: ['UPDATE'],
          flow_on: ['UPDATE'],
          reindex_on: ['UPDATE'],
          monitor_backoff_on: ['UPDATE'],
        },
      },
      queue: { grants: ['SELECT', 'INSERT', 'UPDATE'] },
      schedule: { grants: ['SELECT', 'UPDATE'] },
      subscription: { grants: [] },
      bam: { grants: [] },
      job: { grants: ['SELECT', 'INSERT', 'UPDATE'] },
      job_common: { grants: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
      warning: { grants: [] },
      queue_stats: { grants: [] },
      job_dependency: { grants: ['SELECT', 'DELETE'] },
      instance: { grants: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
    },
  },
};

/**
 * Rule 3: names that suggest personal data, matched against a name's parts split at `_`. `x`
 * matches a whole part, `x*` a part that starts with it, `*x` one that ends with it and `*x*` one
 * that holds it; a pattern with `_` matches that many consecutive parts. `ip` only starts a part,
 * so `recipient`, `tip` and `skip` pass while `ipv4` does not. `*token*` catches `tokens_used`:
 * a false positive costs one written reviewed reason, and a false negative is the failure.
 */
export const PERSONAL_NAMES: readonly string[] = [
  '*email*',
  '*mail*',
  '*phone*',
  '*name*',
  '*address*',
  'ip*',
  '*token*',
  '*secret*',
  '*password*',
  '*birth*',
  '*user_agent*',
  '*useragent*',
  'dob',
  'ssn',
];

/** Rule 3: types that hold an address on a network or a device. */
const PERSONAL_TYPES: ReadonlySet<string> = new Set(['inet', 'cidr', 'macaddr', 'macaddr8']);

/**
 * Rule 4, PRIV-08: names of a contact list or a precise location, matched as PERSONAL_NAMES are.
 * `lat`, `lng` and `lon` are whole parts only, so `latency_ms` and `translated_at` pass;
 * `location*` only starts a part, so `allocation` passes (`geolocation` is caught by `geo*`).
 * `lon`, `latlng*`, `latlon*`, `coords`, `coordinates` and `gps*` are not in D3's list; they are
 * added because a miss is the failure. `coords` and `coordinates` are whole parts, so
 * `coordinator_id` passes.
 */
export const CONTACT_OR_LOCATION_NAMES: readonly string[] = [
  '*contact*',
  '*latitude*',
  '*longitude*',
  'lat',
  'lng',
  'lon',
  'geo*',
  'location*',
  'latlng*',
  'latlon*',
  'coords',
  'coordinates',
  'gps*',
];

/** Rule 4, PRIV-08: Postgres's geometric types and PostGIS's. */
const LOCATION_TYPES: ReadonlySet<string> = new Set([
  'point',
  'line',
  'lseg',
  'box',
  'path',
  'polygon',
  'circle',
  'geometry',
  'geography',
  'box2d',
  'box3d',
]);

/**
 * Types that may hold anything, a person included (I6): outside identity and device tables a
 * column of one is classed personal or carries a reviewed reason saying what it holds.
 */
const CONTAINER_TYPES: ReadonlySet<string> = new Set(['json', 'jsonb', 'hstore', 'xml']);

/** The table every player reference points at, and its key. */
const PLAYERS_TABLE = 'public.players';
const PLAYERS_KEY = 'id';

const PERSONAL_AREAS: ReadonlySet<Area> = new Set(['identity', 'device']);
const LEDGER_FORBIDDEN: readonly string[] = ['UPDATE', 'DELETE', 'TRUNCATE'];

/** Every module's entries. A module that adds a `tables.ts` with tables adds its entries here. */
export const dataMap: DataMap = mergeDataMaps(players, rateLimit);

/** The settings the gate runs with. BE-03 sets `authUserTable`. */
export const dataMapSettings: DataMapSettings = {};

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

function partMatches(part: string, pattern: string): boolean {
  const starts = pattern.startsWith('*');
  const ends = pattern.endsWith('*');
  const word = pattern.slice(starts ? 1 : 0, ends ? -1 : undefined);
  if (starts && ends) return part.includes(word);
  if (starts) return part.endsWith(word);
  if (ends) return part.startsWith(word);
  return part === word;
}

/** True when the column's name matches one of `patterns`, read as PERSONAL_NAMES describes. */
function nameMatches(column: string, patterns: readonly string[]): boolean {
  const parts = column.toLowerCase().split('_');
  return patterns.some((pattern) => {
    const width = pattern.split('_').length;
    for (let i = 0; i + width <= parts.length; i += 1) {
      if (partMatches(parts.slice(i, i + width).join('_'), pattern)) return true;
    }
    return false;
  });
}

/** The first of the column's base types, its composite's fields' included, that is in `types`. */
function typeIn(column: CatalogColumn, types: ReadonlySet<string>): string | undefined {
  return [column.type, ...column.fieldTypes].find((type) => types.has(type));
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

function checkColumns(name: string, table: CatalogTable, entry: TableEntry): string[] {
  const findings: string[] = [];
  for (const [column, type] of Object.entries(table.columns)) {
    const { cls, reviewed } = classOf(entry.columns[column]);
    const personalArea = PERSONAL_AREAS.has(entry.area);
    const at = `${name}.${column}`;
    if (cls === undefined) {
      findings.push(
        `${at} is in the database but not in its data map entry; class it personal, player_ref or none`,
      );
    }
    // Rule 2, the done-when.
    if (cls === 'personal' && !personalArea) {
      findings.push(
        `${at} is classed personal in a ${entry.area} table; personal data belongs only in identity and device tables, so move the column or its table`,
      );
    }
    // Rule 3, for every class but personal: a column with no class is caught for its name as
    // well as for its missing entry, and a player_ref named `email` is still caught (I3).
    if (cls !== 'personal' && !reviewed) {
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
    if (container !== undefined && !personalArea && cls !== 'personal' && !reviewed) {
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
      ...checkColumns(name, table, entry),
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
  return findings;
}

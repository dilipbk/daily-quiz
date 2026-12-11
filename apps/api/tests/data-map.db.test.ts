import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  checkDataMap,
  dataMap,
  dataMapSettings,
  type DataMap,
  type TableEntry,
} from '../src/db/data-map.ts';
import { readCatalog } from './db/catalog.ts';
import { useTestDatabase } from './db/harness.ts';

// The data map held to the migrated database (D3, BE-02): every table and column is classed, and
// personal data sits only where account deletion and the privacy rules can find it.
const db = useTestDatabase();

async function asOwner(sql: string): Promise<void> {
  const client = new Client({ connectionString: db.ownerUrl });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

/** A game table's entry with every column classed none. */
function gameTable(columns: TableEntry['columns'], grants: TableEntry['grants'] = []): TableEntry {
  return { area: 'game', kind: 'state', grants, columns };
}

/** The gate's findings about one table, on the real catalog, with `extra` entries in the map. */
async function findingsFor(table: string, extra: DataMap): Promise<string[]> {
  const findings = checkDataMap(await readCatalog(db.ownerUrl), { ...dataMap, ...extra });
  return findings.filter(
    (finding) => finding.startsWith(`${table}.`) || finding.startsWith(`${table} `),
  );
}

const plainColumn = { array: false, domain: false, composite: false, fieldTypes: [] };

describe('the data map on the migrated database', () => {
  it('done-when: personal data sits only in identity and device tables', async () => {
    expect(checkDataMap(await readCatalog(db.ownerUrl), dataMap)).toEqual([]);
  });

  it("the migrated database passes with exactly one exception in force: the limiter's key hash", async () => {
    const catalog = await readCatalog(db.ownerUrl);
    expect(
      checkDataMap(catalog, dataMap, { ...dataMapSettings, personalDataExceptions: [] }),
    ).toEqual([
      'public.rate_limit_windows.key_hash is classed pseudonymised in an ops table; personal data belongs only in identity and device tables, so move the column or its table',
    ]);
  });

  it('the catalog sees the players table, its grants and its primary key', async () => {
    const catalog = await readCatalog(db.ownerUrl);
    expect(catalog.tables['public.players']).toEqual({
      columns: {
        id: { type: 'uuid', ...plainColumn },
        created_at: { type: 'timestamptz', ...plainColumn },
      },
      grants: ['INSERT', 'SELECT'],
      columnGrants: {},
      partitionGrants: {},
      partitionColumnGrants: {},
      constraints: [{ name: 'players_pkey', kind: 'primary', columns: ['id'] }],
    });
    expect(catalog.tables['public.pgmigrations']?.grants).toEqual([]);
  });

  it('PRIV-08: a latitude column and a point column in a test-made table are findings', async () => {
    await asOwner(`CREATE TABLE places (
      id bigint CONSTRAINT places_pkey PRIMARY KEY, latitude float8, spot point)`);
    const entry = gameTable({ id: 'none', latitude: 'none', spot: 'none' });
    expect(await findingsFor('public.places', { 'public.places': entry })).toEqual([
      'public.places.latitude looks like a contact list or a precise location by its name; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
      'public.places.spot looks like a contact list or a precise location by its type point; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
    ]);
  });

  it('a domain or a composite is read through to its base types, and jsonb needs a class (I2, I6)', async () => {
    await asOwner(`
      CREATE DOMAIN spot_d AS point;
      CREATE DOMAIN origin_d AS inet;
      CREATE TYPE visit AS (seen_at timestamptz, seen_where point);
      CREATE TABLE visits (
        id bigint CONSTRAINT visits_pkey PRIMARY KEY,
        here spot_d,
        origin origin_d,
        trail spot_d[],
        visit visit,
        profile jsonb
      )`);
    const catalog = await readCatalog(db.ownerUrl);
    expect(catalog.tables['public.visits']?.columns).toEqual({
      id: { type: 'int8', ...plainColumn },
      here: { type: 'point', ...plainColumn, domain: true },
      origin: { type: 'inet', ...plainColumn, domain: true },
      trail: { type: 'point', ...plainColumn, domain: true, array: true },
      visit: {
        type: 'visit',
        ...plainColumn,
        composite: true,
        fieldTypes: ['timestamptz', 'point'],
      },
      profile: { type: 'jsonb', ...plainColumn },
    });
    const entry = gameTable({
      id: 'none',
      here: 'none',
      origin: 'none',
      trail: 'none',
      visit: { class: 'none', reviewed: 'when and where a player was' },
      profile: 'none',
    });
    expect(await findingsFor('public.visits', { 'public.visits': entry })).toEqual([
      'public.visits.here looks like a contact list or a precise location by its type point; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
      'public.visits.origin is classed none but its type inet suggests personal data; class it personal or give a reviewed reason',
      'public.visits.trail looks like a contact list or a precise location by its type point; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
      'public.visits.visit looks like a contact list or a precise location by its type point; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
      'public.visits.profile is of type jsonb, which may hold anything; class it personal (in an identity or device table) or give a reviewed reason saying what it holds',
    ]);
  });

  it("a grant on a partition is held to its parent's entry (M7)", async () => {
    await asOwner(`
      CREATE TABLE events (
        id bigint, on_day date, CONSTRAINT events_pkey PRIMARY KEY (id, on_day)
      ) PARTITION BY RANGE (on_day);
      CREATE TABLE events_2026 PARTITION OF events
        FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
      GRANT SELECT ON events TO app_runtime;
      GRANT SELECT, UPDATE ON events_2026 TO app_runtime;`);
    const entry = gameTable({ id: 'none', on_day: 'none' }, ['SELECT']);
    expect(await findingsFor('public.events', { 'public.events': entry })).toEqual([]);
    expect(await findingsFor('public.events_2026', { 'public.events': entry })).toEqual([
      "public.events_2026 is a partition of public.events and grants the application UPDATE, which its parent's entry does not list; revoke it",
    ]);
  });

  it("a column grant on a partition is held to its parent's entry (M7)", async () => {
    await asOwner(`
      CREATE TABLE tallies (
        id bigint, on_day date, score int, CONSTRAINT tallies_pkey PRIMARY KEY (id, on_day)
      ) PARTITION BY RANGE (on_day);
      CREATE TABLE tallies_2026 PARTITION OF tallies
        FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
      GRANT UPDATE (score) ON tallies_2026 TO app_runtime;`);
    const entry = gameTable({ id: 'none', on_day: 'none', score: 'none' });
    expect(await findingsFor('public.tallies_2026', { 'public.tallies': entry })).toEqual([
      "public.tallies_2026.score is a column of a partition of public.tallies and grants the application UPDATE on the column, which its parent's entry does not list; revoke it",
    ]);
  });

  it('a unique index whose key is the primary key, with INCLUDE columns, is no natural key (N1)', async () => {
    await asOwner(`
      CREATE TABLE ledger_rows (id bigint CONSTRAINT ledger_rows_pkey PRIMARY KEY, amount int);
      CREATE UNIQUE INDEX ledger_rows_id_key ON ledger_rows (id) INCLUDE (amount);`);
    const catalog = await readCatalog(db.ownerUrl);
    expect(catalog.tables['public.ledger_rows']?.constraints).toContainEqual({
      name: 'ledger_rows_id_key',
      kind: 'unique',
      columns: ['id'],
    });
    const entry: TableEntry = { ...gameTable({ id: 'none', amount: 'none' }), kind: 'ledger' };
    expect(await findingsFor('public.ledger_rows', { 'public.ledger_rows': entry })).toEqual([
      'public.ledger_rows is a ledger with no unique constraint besides its primary key; add a unique natural key so a retried write cannot append twice',
    ]);
  });

  it('a foreign key to a partitioned table is read once, not once per partition (N4)', async () => {
    await asOwner(`
      CREATE TABLE days (id bigint, CONSTRAINT days_pkey PRIMARY KEY (id)) PARTITION BY RANGE (id);
      CREATE TABLE days_low PARTITION OF days FOR VALUES FROM (0) TO (1000);
      CREATE TABLE days_high PARTITION OF days FOR VALUES FROM (1000) TO (2000);
      CREATE TABLE marks (
        id bigint CONSTRAINT marks_pkey PRIMARY KEY,
        day_id bigint CONSTRAINT marks_day_id_fkey REFERENCES days (id)
      );`);
    const catalog = await readCatalog(db.ownerUrl);
    const foreign = catalog.tables['public.marks']?.constraints.filter(
      (constraint) => constraint.kind === 'foreign',
    );
    expect(foreign).toEqual([
      {
        name: 'marks_day_id_fkey',
        kind: 'foreign',
        columns: ['day_id'],
        references: 'public.days',
        referencedColumns: ['id'],
      },
    ]);
  });

  // Last: they change the players table in this file's database.
  it('the gate sees a column added behind its back', async () => {
    await asOwner('ALTER TABLE players ADD COLUMN email text');
    expect(await findingsFor('public.players', {})).toEqual([
      'public.players.email is in the database but not in its data map entry; class it personal, player_ref or none',
      'public.players.email has no class but its name suggests personal data; class it personal or give a reviewed reason',
    ]);
  });

  it('the gate sees a grant, a column grant and an unmapped table made behind its back', async () => {
    await asOwner(`
      GRANT UPDATE ON players TO app_runtime;
      GRANT SELECT (id) ON pgmigrations TO app_runtime;
      CREATE TABLE notes (
        id int CONSTRAINT notes_pkey PRIMARY KEY,
        player_id uuid CONSTRAINT notes_player_id_fkey REFERENCES players (id)
      );`);
    const catalog = await readCatalog(db.ownerUrl);
    expect(catalog.tables['public.notes']?.constraints).toContainEqual({
      name: 'notes_player_id_fkey',
      kind: 'foreign',
      columns: ['player_id'],
      references: 'public.players',
      referencedColumns: ['id'],
    });
    expect(catalog.tables['public.pgmigrations']?.columnGrants).toEqual({ id: ['SELECT'] });
    expect(checkDataMap(catalog, dataMap)).toEqual(
      expect.arrayContaining([
        'public.players grants the application INSERT, SELECT, UPDATE but its entry says INSERT, SELECT; change the migration or the entry',
        "public.notes is in the database but has no entry in the data map; add one to its module's tables.ts",
        'public.pgmigrations.id is outside the data map but grants the application SELECT on the column; revoke it',
      ]),
    );
  });
});

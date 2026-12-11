import { describe, expect, it } from 'vitest';
import {
  PERSONAL_DATA_EXCEPTIONS,
  checkDataMap,
  mergeDataMaps,
  type CatalogColumn,
  type CatalogConstraint,
  type CatalogSnapshot,
  type CatalogTable,
  type DataMap,
  type TableEntry,
} from '../src/db/data-map.ts';
import { CONTACT_OR_LOCATION_NAMES, PERSONAL_NAMES } from '../src/db/data-map-heuristics.ts';

// The data map's gate, one rule of D3 at a time, each on a made-up catalog so the rule is seen
// to fail when it is broken (CS-30). The real database is checked in data-map.db.test.ts.

/** A column of a plain type; `_point` is an array of point, as Postgres names it. */
function column(type: string): CatalogColumn {
  const array = type.startsWith('_');
  return {
    type: array ? type.slice(1) : type,
    array,
    domain: false,
    composite: false,
    fieldTypes: [],
  };
}

function table(
  columns: Record<string, string | CatalogColumn>,
  extra: Partial<CatalogTable> = {},
): CatalogTable {
  return {
    columns: Object.fromEntries(
      Object.entries(columns).map(([name, type]) => [
        name,
        typeof type === 'string' ? column(type) : type,
      ]),
    ),
    grants: ['INSERT', 'SELECT'],
    columnGrants: {},
    partitionGrants: {},
    partitionColumnGrants: {},
    constraints: [{ name: 'x_pkey', kind: 'primary', columns: ['id'] }],
    ...extra,
  };
}

function entry(columns: TableEntry['columns'], extra: Partial<TableEntry> = {}): TableEntry {
  return { area: 'game', kind: 'state', grants: ['SELECT', 'INSERT'], columns, ...extra };
}

function catalogOf(tables: Record<string, CatalogTable>): CatalogSnapshot {
  return { tables };
}

/** One table, `public.t`, in both the catalog and the map, with the given column. */
function oneColumn(
  name: string,
  type: string | CatalogColumn,
  cls: TableEntry['columns'][string],
  area: TableEntry['area'] = 'game',
): string[] {
  return [
    ...checkDataMap(
      catalogOf({ 'public.t': table({ id: 'uuid', [name]: type }) }),
      { 'public.t': entry({ id: 'none', [name]: cls }, { area }) },
      {},
    ),
  ];
}

const PLAYER_FKEY: CatalogConstraint = {
  name: 't_player_id_fkey',
  kind: 'foreign',
  columns: ['player_id'],
  references: 'public.players',
  referencedColumns: ['id'],
};

describe('the data map gate (D3, PRIV-08)', () => {
  it('a clean catalog has no findings', () => {
    expect(oneColumn('score', 'int4', 'none')).toEqual([]);
  });

  it('done-when: a personal column in a game table is a finding', () => {
    expect(oneColumn('nickname', 'text', 'personal')).toEqual([
      'public.t.nickname is classed personal in a game table; personal data belongs only in identity and device tables, so move the column or its table',
    ]);
  });

  it('done-when: a personal column in an identity or a device table is not a finding', () => {
    expect(oneColumn('nickname', 'text', 'personal', 'identity')).toEqual([]);
    expect(oneColumn('push_token', 'text', 'personal', 'device')).toEqual([]);
  });

  it('PRIV-08: a latitude column is a finding in any table', () => {
    const finding =
      'public.t.latitude looks like a contact list or a precise location by its name; PRIV-08 allows neither in any table, so keep a two-letter region code instead';
    expect(oneColumn('latitude', 'float8', 'none')).toEqual([finding]);
    // Not even an identity table, and not with a reviewed reason.
    expect(
      oneColumn('latitude', 'float8', { class: 'personal', reviewed: 'needed' }, 'identity'),
    ).toEqual([finding]);
  });

  it('PRIV-08: a point column is a finding in any table', () => {
    expect(oneColumn('spot', 'point', 'personal', 'device')).toEqual([
      'public.t.spot looks like a contact list or a precise location by its type point; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
    ]);
    expect(oneColumn('area', 'geometry', 'none')).toHaveLength(1);
    expect(oneColumn('trail', '_point', 'none')).toHaveLength(1);
  });

  it('PRIV-08: a contacts column is a finding in any table', () => {
    expect(oneColumn('contacts', 'jsonb', 'personal', 'identity')).toHaveLength(1);
  });

  it('a column named email classed none is a finding without a reviewed reason', () => {
    expect(oneColumn('email', 'text', 'none')).toEqual([
      'public.t.email is classed none but its name suggests personal data; class it personal or give a reviewed reason',
    ]);
    expect(
      oneColumn('email', 'text', { class: 'none', reviewed: 'holds a hash, never the address' }),
    ).toEqual([]);
    // An empty reason is no reason.
    expect(oneColumn('email', 'text', { class: 'none', reviewed: ' ' })).toHaveLength(1);
  });

  it('a column of type inet classed none is a finding without a reviewed reason', () => {
    expect(oneColumn('origin', 'inet', 'none')).toEqual([
      'public.t.origin is classed none but its type inet suggests personal data; class it personal or give a reviewed reason',
    ]);
  });

  it('the name check reads whole parts of the name', () => {
    // Each of these must be caught: a miss is the failure the gate exists for.
    for (const name of [
      'email',
      'email_address',
      'first_name',
      'username',
      'phone_number',
      'ip',
      'ipv4',
      'ip_address',
      'user_agent',
      'useragent',
      'date_of_birth',
      'birthday',
      'password_hash',
      'refresh_token',
      'client_secret',
      'e_mail',
      'mailbox',
      'dob',
      'ssn',
    ]) {
      expect(oneColumn(name, 'text', 'none'), name).toHaveLength(1);
    }
    // Near misses that must pass. `tokens_used` is caught on purpose: a false positive costs one
    // written reviewed reason, a false negative lets personal data through.
    for (const name of [
      'recipient',
      'description',
      'skip_count',
      'tip',
      'zip_code_region',
      'main_category',
      'adobe_id',
      'lessons',
    ]) {
      expect(oneColumn(name, 'text', 'none'), name).toEqual([]);
    }
    expect(oneColumn('tokens_used', 'int4', 'none')).toHaveLength(1);
  });

  it('the location check reads whole parts of the name', () => {
    for (const name of [
      'lat',
      'lng',
      'lon',
      'longitude',
      'geohash',
      'location',
      'contact_ids',
      'latlng',
      'latlong',
      'coords',
      'coordinates',
      'gps',
      'gps_fix',
    ]) {
      expect(oneColumn(name, 'text', 'none'), name).toHaveLength(1);
    }
    for (const name of [
      'latency_ms',
      'allocation',
      'translated_at',
      'region',
      'coordinator_id',
      'gpus',
    ]) {
      expect(oneColumn(name, 'text', 'none'), name).toEqual([]);
    }
  });

  it("the word lists are pinned: D3's words and the review's additions", () => {
    expect(PERSONAL_NAMES).toEqual([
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
    ]);
    expect(CONTACT_OR_LOCATION_NAMES).toEqual([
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
    ]);
  });

  it('a table with no entry is a finding', () => {
    expect(checkDataMap(catalogOf({ 'public.t': table({ id: 'uuid' }) }), {}, {})).toEqual([
      "public.t is in the database but has no entry in the data map; add one to its module's tables.ts",
    ]);
  });

  it('an entry with no table is a finding', () => {
    expect(checkDataMap(catalogOf({}), { 'public.t': entry({ id: 'none' }) }, {})).toEqual([
      'public.t has an entry in the data map but no table in the database; remove the entry or add its migration',
    ]);
  });

  it('a column with no class, or a class with no column, is a finding', () => {
    expect(
      checkDataMap(
        catalogOf({ 'public.t': table({ id: 'uuid', score: 'int4' }) }),
        { 'public.t': entry({ id: 'none', level: 'none' }) },
        {},
      ),
    ).toEqual([
      'public.t.score is in the database but not in its data map entry; class it personal, player_ref or none',
      'public.t.level is in the data map entry but not in the database; remove it from the entry',
    ]);
  });

  it('a column added with no class and a personal name gives both findings', () => {
    expect(
      checkDataMap(
        catalogOf({ 'public.t': table({ id: 'uuid', email: 'text' }) }),
        { 'public.t': entry({ id: 'none' }) },
        {},
      ),
    ).toEqual([
      'public.t.email is in the database but not in its data map entry; class it personal, player_ref or none',
      'public.t.email has no class but its name suggests personal data; class it personal or give a reviewed reason',
    ]);
  });

  it('grants that differ from the entry are a finding', () => {
    expect(
      checkDataMap(
        catalogOf({ 'public.t': table({ id: 'uuid' }, { grants: ['SELECT', 'TRUNCATE'] }) }),
        { 'public.t': entry({ id: 'none' }) },
        {},
      ),
    ).toEqual([
      'public.t grants the application SELECT, TRUNCATE but its entry says INSERT, SELECT; change the migration or the entry',
    ]);
  });

  it('a column grant the entry does not list is a finding', () => {
    const catalog = catalogOf({
      'public.t': table({ id: 'uuid', score: 'int4' }, { columnGrants: { score: ['UPDATE'] } }),
    });
    expect(checkDataMap(catalog, { 'public.t': entry({ id: 'none', score: 'none' }) }, {})).toEqual(
      [
        'public.t.score grants the application UPDATE on the column but its entry says nothing; change the migration or the entry',
      ],
    );
    const listed = entry({ id: 'none', score: 'none' }, { columnGrants: { score: ['UPDATE'] } });
    expect(checkDataMap(catalog, { 'public.t': listed }, {})).toEqual([]);
  });

  it('a table outside the map by a named exception still may not grant the application anything', () => {
    expect(
      checkDataMap(
        catalogOf({ 'public.pgmigrations': table({ id: 'int4' }, { grants: [] }) }),
        {},
        {},
      ),
    ).toEqual([]);
    expect(
      checkDataMap(
        catalogOf({ 'public.pgmigrations': table({ id: 'int4' }, { grants: ['SELECT'] }) }),
        {},
        {},
      ),
    ).toEqual([
      'public.pgmigrations is outside the data map but grants the application SELECT; revoke it',
    ]);
  });

  it("a library's schema: its named tables need no column entries, any other table is a finding", () => {
    const catalog = catalogOf({
      // A column whose name would need a class anywhere else.
      'pgboss.queue': table({ name: 'text' }, { grants: ['INSERT', 'SELECT', 'UPDATE'] }),
      'pgboss.player_contacts': table({ email: 'text' }, { grants: [] }),
      'pgboss.job': table(
        { id: 'uuid' },
        {
          grants: ['INSERT', 'SELECT', 'UPDATE'],
          partitionGrants: { 'pgboss.job_extra': ['SELECT'] },
        },
      ),
    });

    expect(checkDataMap(catalog, {}, {})).toEqual([
      'pgboss.player_contacts is in the pgboss schema, which belongs to a library, but is not one of its tables; list it in LIBRARY_SCHEMAS if the library made it, or move it to a schema with entries',
      'pgboss.job_extra is in the pgboss schema, which belongs to a library, but is not one of its tables; list it in LIBRARY_SCHEMAS if the library made it, or move it to a schema with entries',
    ]);
  });

  it('a ledger with UPDATE is a finding', () => {
    const unique = { name: 't_ref_key', kind: 'unique' as const, columns: ['ref'] };
    const pkey = { name: 't_pkey', kind: 'primary' as const, columns: ['id'] };
    expect(
      checkDataMap(
        catalogOf({
          'public.t': table(
            { id: 'uuid', ref: 'text' },
            { grants: ['INSERT', 'SELECT', 'UPDATE'], constraints: [pkey, unique] },
          ),
        }),
        {
          'public.t': entry(
            { id: 'none', ref: 'none' },
            { kind: 'ledger', grants: ['SELECT', 'INSERT', 'UPDATE'] },
          ),
        },
        {},
      ),
    ).toEqual([
      'public.t is a ledger but the application may UPDATE it; a ledger is only appended to, so grant SELECT and INSERT alone',
    ]);
  });

  it('a ledger with DELETE or TRUNCATE is a finding', () => {
    const unique = { name: 't_ref_key', kind: 'unique' as const, columns: ['ref'] };
    const pkey = { name: 't_pkey', kind: 'primary' as const, columns: ['id'] };
    for (const grant of ['DELETE', 'TRUNCATE']) {
      expect(
        checkDataMap(
          catalogOf({
            'public.t': table(
              { id: 'uuid', ref: 'text' },
              { grants: ['INSERT', 'SELECT', grant], constraints: [pkey, unique] },
            ),
          }),
          { 'public.t': entry({ id: 'none', ref: 'none' }, { kind: 'ledger' }) },
          {},
        ),
      ).toContain(
        `public.t is a ledger but the application may ${grant} it; a ledger is only appended to, so grant SELECT and INSERT alone`,
      );
    }
  });

  it('a ledger with no unique natural key is a finding', () => {
    const finding =
      'public.t is a ledger with no unique constraint besides its primary key; add a unique natural key so a retried write cannot append twice';
    const ledger = (constraints: CatalogConstraint[]): readonly string[] =>
      checkDataMap(
        catalogOf({
          'public.t': table(
            { id: 'uuid', ref: 'text' },
            { constraints: [{ name: 't_pkey', kind: 'primary', columns: ['id'] }, ...constraints] },
          ),
        }),
        { 'public.t': entry({ id: 'none', ref: 'none' }, { kind: 'ledger' }) },
        {},
      );
    expect(ledger([])).toEqual([finding]);
    // None of these is a natural key: partial, on an expression, or the primary key again.
    expect(
      ledger([{ name: 't_ref_key', kind: 'unique', columns: ['ref'], partial: true }]),
    ).toEqual([finding]);
    expect(ledger([{ name: 't_ref_key', kind: 'unique', columns: [], expression: true }])).toEqual([
      finding,
    ]);
    expect(ledger([{ name: 't_id_key', kind: 'unique', columns: ['id'] }])).toEqual([finding]);
    expect(ledger([{ name: 't_ref_key', kind: 'unique', columns: ['ref'] }])).toEqual([]);
  });

  /** `public.t` with a `player_id` of `type`, classed player_ref, with these constraints. */
  function playerRef(
    type: string,
    constraints: CatalogConstraint[],
    extra: Partial<TableEntry> = { onAccountDeletion: 'keep' },
  ): readonly string[] {
    return checkDataMap(
      catalogOf({
        'public.t': table(
          { id: 'uuid', player_id: type },
          { constraints: [{ name: 't_pkey', kind: 'primary', columns: ['id'] }, ...constraints] },
        ),
      }),
      { 'public.t': entry({ id: 'none', player_id: 'player_ref' }, extra) },
      {},
    );
  }

  it('a player_ref table with no deletion rule is a finding', () => {
    expect(playerRef('uuid', [PLAYER_FKEY], {})).toEqual([
      'public.t has a player_ref column but no onAccountDeletion rule; say whether deleting an account deletes or keeps its rows',
    ]);
    expect(playerRef('uuid', [PLAYER_FKEY])).toEqual([]);
  });

  it('a player_ref column that is not a uuid is a finding', () => {
    expect(playerRef('text', [PLAYER_FKEY])).toEqual([
      'public.t.player_id is classed player_ref but is of type text; a player reference is a uuid',
    ]);
    expect(playerRef('_uuid', [PLAYER_FKEY])).toHaveLength(1);
  });

  it('a player_ref column with no foreign key to players (id) is a finding', () => {
    const finding =
      'public.t.player_id is classed player_ref but has no foreign key to public.players (id); add one, or class the column otherwise';
    expect(playerRef('uuid', [])).toEqual([finding]);
    expect(playerRef('uuid', [{ ...PLAYER_FKEY, references: 'public.other' }])).toEqual([finding]);
    expect(playerRef('uuid', [{ ...PLAYER_FKEY, referencedColumns: ['other'] }])).toEqual([
      finding,
    ]);
    expect(playerRef('uuid', [{ ...PLAYER_FKEY, columns: ['player_id', 'id'] }])).toEqual([
      finding,
    ]);
  });

  it('players.id is the one player_ref with no foreign key, being the key itself', () => {
    expect(
      checkDataMap(
        catalogOf({ 'public.players': table({ id: 'uuid' }) }),
        { 'public.players': entry({ id: 'player_ref' }, { onAccountDeletion: 'delete' }) },
        {},
      ),
    ).toEqual([]);
  });

  it('a personal name classed player_ref is still a finding', () => {
    expect(
      checkDataMap(
        catalogOf({
          'public.t': table(
            { id: 'uuid', email: 'uuid' },
            {
              constraints: [
                { name: 't_pkey', kind: 'primary', columns: ['id'] },
                { ...PLAYER_FKEY, columns: ['email'] },
              ],
            },
          ),
        }),
        {
          'public.t': entry({ id: 'none', email: 'player_ref' }, { onAccountDeletion: 'delete' }),
        },
        {},
      ),
    ).toEqual([
      'public.t.email is classed player_ref but its name suggests personal data; class it personal or give a reviewed reason',
    ]);
  });

  it('a domain or a composite carries its base type to the type rules', () => {
    const domain = (type: string): CatalogColumn => ({ ...column(type), domain: true });
    expect(oneColumn('spot', domain('point'), 'none')).toEqual([
      'public.t.spot looks like a contact list or a precise location by its type point; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
    ]);
    expect(oneColumn('origin', domain('inet'), 'none')).toEqual([
      'public.t.origin is classed none but its type inet suggests personal data; class it personal or give a reviewed reason',
    ]);
    const composite: CatalogColumn = {
      type: 'visit',
      array: false,
      domain: false,
      composite: true,
      fieldTypes: ['timestamptz', 'point'],
    };
    expect(
      oneColumn('visit', composite, { class: 'none', reviewed: 'a visit: when and where' }),
    ).toEqual([
      'public.t.visit looks like a contact list or a precise location by its type point; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
    ]);
  });

  it('a container column outside identity and device needs personal or a reviewed reason', () => {
    const composite: CatalogColumn = {
      type: 'settings',
      array: false,
      domain: false,
      composite: true,
      fieldTypes: ['int4'],
    };
    for (const [type, shown] of [
      ['json', 'json'],
      ['jsonb', 'jsonb'],
      ['_jsonb', 'jsonb'],
      ['hstore', 'hstore'],
      ['xml', 'xml'],
      [composite, 'settings'],
    ] as const) {
      expect(oneColumn('profile', type, 'none'), shown).toEqual([
        `public.t.profile is of type ${shown}, which may hold anything; class it personal (in an identity or device table) or give a reviewed reason saying what it holds`,
      ]);
      expect(
        oneColumn('profile', type, { class: 'none', reviewed: 'feature flags, never a person' }),
        shown,
      ).toEqual([]);
      expect(oneColumn('profile', type, 'personal', 'identity'), shown).toEqual([]);
    }
    // Personal in a game table is rule 2's finding, not a second one.
    expect(oneColumn('profile', 'jsonb', 'personal')).toEqual([
      'public.t.profile is classed personal in a game table; personal data belongs only in identity and device tables, so move the column or its table',
    ]);
  });

  it("a column grant on a partition that its parent's entry does not list is a finding", () => {
    const catalog = catalogOf({
      'public.t': table(
        { id: 'uuid', score: 'int4' },
        { partitionColumnGrants: { 'public.t_2026': { score: ['UPDATE'] } } },
      ),
    });
    expect(checkDataMap(catalog, { 'public.t': entry({ id: 'none', score: 'none' }) }, {})).toEqual(
      [
        "public.t_2026.score is a column of a partition of public.t and grants the application UPDATE on the column, which its parent's entry does not list; revoke it",
      ],
    );
    const listed = entry({ id: 'none', score: 'none' }, { columnGrants: { score: ['UPDATE'] } });
    // The parent's own column grant is then missing, which is its own finding; the partition's is not.
    expect(checkDataMap(catalog, { 'public.t': listed }, {})).toEqual([
      'public.t.score grants the application nothing on the column but its entry says UPDATE; change the migration or the entry',
    ]);
  });

  it("a grant on a partition that its parent's entry does not list is a finding", () => {
    const catalog = (grants: string[]): CatalogSnapshot =>
      catalogOf({
        'public.t': table({ id: 'uuid' }, { partitionGrants: { 'public.t_2026': grants } }),
      });
    const map = { 'public.t': entry({ id: 'none' }) };
    expect(checkDataMap(catalog(['SELECT']), map, {})).toEqual([]);
    expect(checkDataMap(catalog(['SELECT', 'UPDATE']), map, {})).toEqual([
      "public.t_2026 is a partition of public.t and grants the application UPDATE, which its parent's entry does not list; revoke it",
    ]);
  });

  it("a foreign key to the auth library's user table from outside identity is a finding, once the table is named", () => {
    const fkey = {
      name: 't_user_id_fkey',
      kind: 'foreign' as const,
      columns: ['user_id'],
      references: 'public.user',
    };
    const catalog = catalogOf({
      'public.t': table(
        { id: 'uuid', user_id: 'text' },
        {
          constraints: [{ name: 't_pkey', kind: 'primary', columns: ['id'] }, fkey],
        },
      ),
    });
    const map = (area: TableEntry['area']): DataMap => ({
      'public.t': entry({ id: 'none', user_id: 'none' }, { area }),
    });
    expect(checkDataMap(catalog, map('game'), {})).toEqual([]);
    expect(checkDataMap(catalog, map('game'), { authUserTable: 'public.user' })).toEqual([
      "public.t has foreign key t_user_id_fkey to the auth library's user table public.user from a game table; only identity tables may reference it, so reference players instead",
    ]);
    expect(checkDataMap(catalog, map('identity'), { authUserTable: 'public.user' })).toEqual([]);
  });

  it('two modules may not both give an entry for one table', () => {
    const one: DataMap = { 'public.t': entry({ id: 'none' }) };
    expect(() => mergeDataMaps(one, { 'public.u': entry({ id: 'none' }) })).not.toThrow();
    expect(() => mergeDataMaps(one, { 'public.t': entry({ id: 'personal' }) })).toThrow(
      'public.t has two entries in the data map',
    );
  });
});

describe('personal data outside identity and device tables: only by a recorded exception (ADR 0092 decision 6)', () => {
  const exception = {
    table: 'public.t',
    column: 'caller_hash',
    decision: 'ADR 0000, for the test',
  };
  const pseudonymised = (settings: Parameters<typeof checkDataMap>[2]) => [
    ...checkDataMap(
      catalogOf({ 'public.t': table({ id: 'uuid', caller_hash: 'bytea' }) }),
      { 'public.t': entry({ id: 'none', caller_hash: 'pseudonymised' }, { area: 'ops' }) },
      settings,
    ),
  ];

  it('a pseudonymised column in an ops table without an exception is a finding', () => {
    expect(pseudonymised({})).toEqual([
      'public.t.caller_hash is classed pseudonymised in an ops table; personal data belongs only in identity and device tables, so move the column or its table',
    ]);
  });

  it('a personal column with an exception entry passes, and only that column', () => {
    expect(pseudonymised({ personalDataExceptions: [exception] })).toEqual([]);
    expect(
      pseudonymised({ personalDataExceptions: [{ ...exception, column: 'other_hash' }] }),
    ).toEqual([
      'public.t.caller_hash is classed pseudonymised in an ops table; personal data belongs only in identity and device tables, so move the column or its table',
      'public.t.other_hash is listed in PERSONAL_DATA_EXCEPTIONS but no such column is in the database; remove the exception',
    ]);
  });

  it('an exception for a column that is not personal data outside those tables is a finding', () => {
    expect(oneColumnWith({ personalDataExceptions: [{ ...exception, column: 'score' }] })).toEqual([
      'public.t.score is listed in PERSONAL_DATA_EXCEPTIONS but is not personal data outside an identity or device table; remove the exception',
    ]);
  });

  it('an exception does not let a location through (PRIV-08)', () => {
    const findings = checkDataMap(
      catalogOf({ 'public.t': table({ id: 'uuid', latitude: 'float8' }) }),
      { 'public.t': entry({ id: 'none', latitude: 'pseudonymised' }, { area: 'ops' }) },
      { personalDataExceptions: [{ ...exception, column: 'latitude' }] },
    );
    expect(findings).toEqual([
      'public.t.latitude looks like a contact list or a precise location by its name; PRIV-08 allows neither in any table, so keep a two-letter region code instead',
    ]);
  });

  it("the list holds exactly the limiter key hash: a new exception needs an ADR and the owner's acceptance", () => {
    expect(
      PERSONAL_DATA_EXCEPTIONS,
      "Adding a personal-data exception needs an ADR and the owner's recorded acceptance; then update this test.",
    ).toEqual([
      {
        table: 'public.rate_limit_windows',
        column: 'key_hash',
        decision: 'ADR 0092 decision 6, accepted by the owner 2026-12-11',
      },
    ]);
  });
});

/** `public.t` with an `id` and a `score`, both classed none, in a game table. */
function oneColumnWith(settings: Parameters<typeof checkDataMap>[2]): string[] {
  return [
    ...checkDataMap(
      catalogOf({ 'public.t': table({ id: 'uuid', score: 'int4' }) }),
      { 'public.t': entry({ id: 'none', score: 'none' }) },
      settings,
    ),
  ];
}

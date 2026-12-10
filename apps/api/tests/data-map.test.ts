import { describe, expect, it } from 'vitest';
import {
  checkDataMap,
  CONTACT_OR_LOCATION_NAMES,
  mergeDataMaps,
  PERSONAL_NAMES,
  type CatalogSnapshot,
  type CatalogTable,
  type DataMap,
  type TableEntry,
} from '../src/db/data-map.ts';

// The data map's gate, one rule of D3 at a time, each on a made-up catalog so the rule is seen
// to fail when it is broken (CS-30). The real database is checked in data-map.db.test.ts.

function table(columns: Record<string, string>, extra: Partial<CatalogTable> = {}): CatalogTable {
  return {
    columns,
    grants: ['INSERT', 'SELECT'],
    columnGrants: {},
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
  column: string,
  type: string,
  cls: TableEntry['columns'][string],
  area: TableEntry['area'] = 'game',
): string[] {
  return [
    ...checkDataMap(
      catalogOf({ 'public.t': table({ id: 'uuid', [column]: type }) }),
      { 'public.t': entry({ id: 'none', [column]: cls }, { area }) },
      {},
    ),
  ];
}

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
    ]) {
      expect(oneColumn(name, 'text', 'none'), name).toHaveLength(1);
    }
    // Near misses that must pass. `tokens_used` is caught on purpose: a false positive costs one
    // written reviewed reason, a false negative lets personal data through.
    for (const name of ['recipient', 'description', 'skip_count', 'tip', 'zip_code_region']) {
      expect(oneColumn(name, 'text', 'none'), name).toEqual([]);
    }
    expect(oneColumn('tokens_used', 'int4', 'none')).toHaveLength(1);
  });

  it('the location check reads whole parts of the name', () => {
    for (const name of ['lat', 'lng', 'lon', 'longitude', 'geohash', 'location', 'contact_ids']) {
      expect(oneColumn(name, 'text', 'none'), name).toHaveLength(1);
    }
    for (const name of ['latency_ms', 'allocation', 'translated_at', 'region']) {
      expect(oneColumn(name, 'text', 'none'), name).toEqual([]);
    }
  });

  it('the word lists are the ones D3 names', () => {
    expect(PERSONAL_NAMES).toEqual([
      '*email*',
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

  it('a ledger with no unique natural key is a finding', () => {
    expect(
      checkDataMap(
        catalogOf({ 'public.t': table({ id: 'uuid' }) }),
        { 'public.t': entry({ id: 'none' }, { kind: 'ledger' }) },
        {},
      ),
    ).toEqual([
      'public.t is a ledger with no unique constraint besides its primary key; add a unique natural key so a retried write cannot append twice',
    ]);
  });

  it('a player_ref table with no deletion rule is a finding', () => {
    expect(oneColumn('player_id', 'uuid', 'player_ref')).toEqual([
      'public.t has a player_ref column but no onAccountDeletion rule; say whether deleting an account deletes or keeps its rows',
    ]);
    expect(
      checkDataMap(
        catalogOf({ 'public.t': table({ id: 'uuid', player_id: 'uuid' }) }),
        {
          'public.t': entry({ id: 'none', player_id: 'player_ref' }, { onAccountDeletion: 'keep' }),
        },
        {},
      ),
    ).toEqual([]);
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

import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import { checkDataMap, dataMap } from '../src/db/data-map.ts';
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

describe('the data map on the migrated database', () => {
  it('done-when: personal data sits only in identity and device tables', async () => {
    expect(checkDataMap(await readCatalog(db.ownerUrl), dataMap)).toEqual([]);
  });

  it('PRIV-08: no table holds a contact list or a precise location', async () => {
    expect(checkDataMap(await readCatalog(db.ownerUrl), dataMap)).toEqual([]);
  });

  it('the catalog sees the players table, its grants and its primary key', async () => {
    const catalog = await readCatalog(db.ownerUrl);
    expect(catalog.tables['public.players']).toEqual({
      columns: { id: 'uuid', created_at: 'timestamptz' },
      grants: ['INSERT', 'SELECT'],
      columnGrants: {},
      constraints: [{ name: 'players_pkey', kind: 'primary', columns: ['id'] }],
    });
    expect(catalog.tables['public.pgmigrations']?.grants).toEqual([]);
  });

  // Last: it changes this file's database.
  it('the gate sees a column added behind its back', async () => {
    await asOwner('ALTER TABLE players ADD COLUMN email text');
    expect(checkDataMap(await readCatalog(db.ownerUrl), dataMap)).toEqual([
      'public.players.email is in the database but not in its data map entry; class it personal, player_ref or none',
      'public.players.email has no class but its name suggests personal data; class it personal or give a reviewed reason',
    ]);
  });

  it('the gate sees a grant, a column grant and a foreign key made behind its back', async () => {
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

import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContentFolder } from '@repo/content-tools/node';
import type { ContentFolder } from '@repo/content-tools/node';
import { parseLocalDate } from '@repo/game-rules';
import { beforeAll, describe, expect, it } from 'vitest';
import { ContentRefusal, importBank } from '../src/content/index.ts';
import { createDb } from '../src/db/client.ts';
import { expectAtMostQueries, inParallel, useTestDatabase } from './db/harness.ts';

// BE-04: the import stores only files `validateBank` reports ready (ADR 0082), as versions that
// are appended and never changed (spec §11.2).
const db = useTestDatabase();
const today = parseLocalDate('2026-12-13');
const draft = 'questions/nature-animals/example-which-is-stegosaurus.yaml';
const redPlanet = 'questions/science/example-red-planet.yaml';
const daily = 'dailies/2027-01-04.yaml';

let bank: ContentFolder;
beforeAll(async () => {
  bank = await loadContentFolder(fileURLToPath(new URL('../../../content', import.meta.url)));
});

/** The bank with one file's text changed. */
const edited = (path: string, edit: (text: string) => string): ContentFolder => ({
  ...bank,
  files: bank.files.map((file) => (file.path === path ? { ...file, text: edit(file.text) } : file)),
});

const versions = async (id: string): Promise<number[]> => {
  const { rows } = await db.pool.query<{ version: number }>(
    'SELECT version FROM content_versions WHERE id = $1 ORDER BY version',
    [id],
  );
  return rows.map((row) => row.version);
};

const count = async (): Promise<number> =>
  (await db.pool.query<{ n: number }>('SELECT count(*)::int AS n FROM content_versions')).rows[0]
    ?.n ?? 0;

describe('ADR 0082: an import refuses a file whose level is below ready', () => {
  it('stores nothing when a file is invalid', async () => {
    const broken = edited(redPlanet, (text) => text.replace('domain: science', 'domain: nowhere'));
    await expect(importBank(createDb(db.pool), broken, today)).rejects.toThrow(ContentRefusal);
    await expect(importBank(createDb(db.pool), broken, today)).rejects.toThrow(redPlanet);
    expect(await count()).toBe(0);
  });

  it('stores nothing from a folder with no content', async () => {
    await expect(importBank(createDb(db.pool), { files: [], strays: [] }, today)).rejects.toThrow(
      ContentRefusal,
    );
  });

  it("stores the repository's ready questions, its quiz, its collection and its daily, and names the draft it refused", async () => {
    const report = await expectAtMostQueries(db, 6, () =>
      importBank(createDb(db.pool), bank, today),
    );
    expect(report.added).toHaveLength(16);
    expect(report).toMatchObject({ unchanged: 0, refused: [{ path: draft, level: 'draft' }] });
    expect(await versions('example-which-is-stegosaurus')).toEqual([]);
    expect(await versions('example-red-planet')).toEqual([1]);
    expect(await versions('example-science-warm-up')).toEqual([1]);
    // ADR 0119: a daily is stored under its date.
    expect(report.added).toContainEqual({ kind: 'daily', id: '2027-01-04', version: 1 });
  });

  it('DLY-08: leaves out a daily that lists a question below ready', async () => {
    // The draft is easy, as the question it replaces is, so only its level holds the daily back.
    const pending = edited(daily, (text) =>
      text.replace('example-romeo-and-juliet-author', 'example-which-is-stegosaurus'),
    );
    const report = await importBank(createDb(db.pool), pending, today);
    expect(report.refused.map((file) => file.path)).toContain(daily);
    expect(await versions('2027-01-04')).toEqual([1]);
  });
});

describe('spec §11.2: an edit is a new version', () => {
  const changed = (): ContentFolder =>
    edited(redPlanet, (text) => text.replace('often called', 'sometimes called'));
  beforeAll(async () => {
    await importBank(createDb(db.pool), bank, today);
  });

  it('adds nothing for a bank that has not changed, in a fixed number of statements', async () => {
    const report = await expectAtMostQueries(db, 4, () =>
      importBank(createDb(db.pool), bank, today),
    );
    expect(report).toMatchObject({ added: [], unchanged: 16 });
    expect(await count()).toBe(16);
  });

  it('adds one version for a changed file, however many imports race (roadmap §7)', async () => {
    const reports = await inParallel(5, () => importBank(createDb(db.pool), changed(), today));
    expect(reports.flatMap((report) => report.added)).toEqual([
      { kind: 'question', id: 'example-red-planet', version: 2 },
    ]);
    expect(await versions('example-red-planet')).toEqual([1, 2]);
  });

  it('adds a version when a file goes back to what an older version held', async () => {
    await importBank(createDb(db.pool), changed(), today);
    expect(await importBank(createDb(db.pool), bank, today)).toMatchObject({
      added: [{ kind: 'question', id: 'example-red-planet', version: 3 }],
    });
    expect(await versions('example-red-planet')).toEqual([1, 2, 3]);
  });

  it('keeps a stored version from being changed or removed by the application', async () => {
    for (const statement of [
      "UPDATE content_versions SET file = '{}'",
      'DELETE FROM content_versions',
      'DELETE FROM content_items',
    ]) {
      await expect(db.pool.query(statement)).rejects.toMatchObject({ code: '42501' });
    }
  });
});

describe('ADR 0108: content:import', () => {
  it('prints what it refused and a count, and exits 0', async () => {
    const { runImport } = await import('../scripts/import.ts');
    const lines: string[] = [];
    const code = await runImport([], { DATABASE_URL: db.appUrl }, (line) => lines.push(line));
    expect(code).toBe(0);
    expect(lines).toEqual([
      `refused ${draft}: it is draft, not ready`,
      'imported 0, unchanged 16, refused 1',
    ]);
  });

  it('exits 1 on a folder it cannot import, and says why', async () => {
    const { runImport } = await import('../scripts/import.ts');
    const lines: string[] = [];
    const empty = await mkdtemp(join(tmpdir(), 'no-content-'));
    expect(await runImport([empty], { DATABASE_URL: db.appUrl }, (line) => lines.push(line))).toBe(
      1,
    );
    expect(lines).toEqual(['The folder holds no content files.']);
  });
});

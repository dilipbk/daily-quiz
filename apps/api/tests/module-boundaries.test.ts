import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// The feature-module layout of ADR 0091, held by lint (decision 9). Each rule refuses a file that
// breaks it (CS-30), and each exemption is shown to pass. The files are made up: their text is
// linted under a path in apps/api, with the repository's own config and only the import rule.

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

// Only the import rules run (no-restricted-syntax holds the forms no-restricted-imports does not
// read: a dynamic import() and an import() type), and they need no types, so the made-up files
// need no place in a tsconfig: the project service is turned off for them.
const eslint = new ESLint({
  cwd: repoRoot,
  ruleFilter: ({ ruleId }) =>
    ruleId === 'no-restricted-imports' || ruleId === 'no-restricted-syntax',
  overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
});

/** The rules `source` breaks when it sits at `path` (from apps/api); empty when it passes. */
async function broken(path: string, source: string): Promise<string[]> {
  const [result] = await eslint.lintText(source, { filePath: join(repoRoot, 'apps/api', path) });
  // A parse failure has no rule id: it is reported as itself, so it can never read as a pass.
  return (result?.messages ?? []).map((message) => message.ruleId ?? message.message);
}

const REFUSED = ['no-restricted-imports'];
const REFUSED_SYNTAX = ['no-restricted-syntax'];

describe('the module boundaries (ADR 0091, decision 9)', { timeout: 60_000 }, () => {
  describe('drizzle-orm and pg only in queries.ts, tables.ts, src/db and src/rate-limit', () => {
    it('handlers.ts may not import drizzle-orm', async () => {
      const source = "import { sql } from 'drizzle-orm';\nexport const used = sql;\n";
      expect(await broken('src/sample/handlers.ts', source)).toEqual(REFUSED);
    });

    it('service.ts may not import pg', async () => {
      const source = "import type { Pool } from 'pg';\nexport type Used = Pool;\n";
      expect(await broken('src/sample/service.ts', source)).toEqual(REFUSED);
    });

    it("service.ts may not import drizzle-orm's builders", async () => {
      const source =
        "import { pgTable } from 'drizzle-orm/pg-core';\nexport const used = pgTable;\n";
      expect(await broken('src/sample/service.ts', source)).toEqual(REFUSED);
    });

    it('code outside a module may not import pg either, but takes the Pool type from src/db', async () => {
      const fromPg = "import type { Pool } from 'pg';\nexport type Used = Pool;\n";
      expect(await broken('src/jobs/boss.ts', fromPg)).toEqual(REFUSED);
      // pg-boss is not pg.
      const fromPool =
        "import { PgBoss } from 'pg-boss';\nimport type { Pool } from '../db/pool.ts';\n" +
        'export type Used = [PgBoss, Pool];\n';
      expect(await broken('src/jobs/boss.ts', fromPool)).toEqual([]);
    });

    it('service.ts may import src/db/pool.ts, createPools included', async () => {
      const source =
        "import { createPools } from '../db/pool.ts';\nexport const used = createPools;\n";
      expect(await broken('src/sample/service.ts', source)).toEqual([]);
    });

    it('queries.ts, tables.ts, src/db and src/rate-limit may import both', async () => {
      const source =
        "import { sql } from 'drizzle-orm';\nimport type { Pool } from 'pg';\n" +
        'export const used = sql;\nexport type Used = Pool;\n';
      for (const path of [
        'src/sample/queries.ts',
        'src/sample/tables.ts',
        'src/db/sample.ts',
        'src/rate-limit/sample.ts',
      ]) {
        expect(await broken(path, source), path).toEqual([]);
      }
    });

    it('src/migrate.ts and src/migrate-output.ts may import pg: migrate holds its own connection', async () => {
      const source = "import { Client } from 'pg';\nexport const used = Client;\n";
      expect(await broken('src/migrate.ts', source)).toEqual([]);
      expect(await broken('src/migrate-output.ts', source)).toEqual([]);
      expect(await broken('src/main.ts', source)).toEqual(REFUSED);
    });

    it('migrate-output.ts may not import drizzle-orm: it reads only pg', async () => {
      const source = "import { sql } from 'drizzle-orm';\nexport const used = sql;\n";
      expect(await broken('src/migrate-output.ts', source)).toEqual(REFUSED);
    });
  });

  describe('an import() is held to the same rules as an import declaration', () => {
    it("a dynamic import() of pg, drizzle-orm or a module's queries.ts is refused", async () => {
      for (const specifier of [
        'pg',
        'drizzle-orm',
        'drizzle-orm/pg-core',
        '../players/queries.ts',
      ]) {
        const source = `export const used = await import('${specifier}');\n`;
        expect(await broken('src/sample/service.ts', source), specifier).toEqual(REFUSED_SYNTAX);
      }
      // A handler's own queries.ts, by the handlers rule.
      const own = "export const used = await import('./queries.ts');\n";
      expect(await broken('src/sample/handlers.ts', own)).toEqual(REFUSED_SYNTAX);
      // Where the declaration passes, the import() passes too.
      const allowed = "export const used = await import('pg');\n";
      expect(await broken('src/sample/queries.ts', allowed)).toEqual([]);
      const index = "export const used = await import('../players/index.ts');\n";
      expect(await broken('src/sample/service.ts', index)).toEqual([]);
    });

    it("an import() type of pg or a module's internals is refused", async () => {
      for (const specifier of ['pg', 'drizzle-orm', '../players/service.ts']) {
        const source = `export type Used = import('${specifier}').Anything;\n`;
        expect(await broken('src/sample/service.ts', source), specifier).toEqual(REFUSED_SYNTAX);
      }
      const allowed = "export type Used = import('pg').Pool;\n";
      expect(await broken('src/db/sample.ts', allowed)).toEqual([]);
    });
  });

  describe("a module's files other than index.ts and tables.ts are not importable from outside it", () => {
    it("a module may not import another module's queries.ts", async () => {
      const source =
        "import { insertPlayer } from '../players/queries.ts';\nexport const used = insertPlayer;\n";
      expect(await broken('src/sample/service.ts', source)).toEqual(REFUSED);
    });

    it("code outside a module may not import the module's service.ts", async () => {
      const source =
        "import type { ConfigService } from './config/service.ts';\nexport type Used = ConfigService;\n";
      expect(await broken('src/routes.ts', source)).toEqual(REFUSED);
    });

    it("anything imports another module's index.ts", async () => {
      const fromModule =
        "import { lockPlayer } from '../players/index.ts';\nexport const used = lockPlayer;\n";
      expect(await broken('src/sample/service.ts', fromModule)).toEqual([]);
      const fromOutside =
        "import { createConfigModule } from './config/index.ts';\nexport const used = createConfigModule;\n";
      expect(await broken('src/routes.ts', fromOutside)).toEqual([]);
    });

    it("a module's own files import each other", async () => {
      const source = "import { find } from './queries.ts';\nexport const used = find;\n";
      expect(await broken('src/sample/service.ts', source)).toEqual([]);
    });
  });

  describe("a module's tables.ts only from another tables.ts or queries.ts", () => {
    it("queries.ts imports another module's tables.ts", async () => {
      const source =
        "import { eq } from 'drizzle-orm';\nimport { players } from '../players/tables.ts';\n" +
        'export const used = [eq, players];\n';
      expect(await broken('src/sample/queries.ts', source)).toEqual([]);
    });

    it("tables.ts imports another module's tables.ts, for a foreign key", async () => {
      const source =
        "import { players } from '../players/tables.ts';\nexport const used = players;\n";
      expect(await broken('src/sample/tables.ts', source)).toEqual([]);
    });

    it('tables.ts may import the DataMap type from src/db', async () => {
      const source =
        "import { pgTable } from 'drizzle-orm/pg-core';\nimport type { DataMap } from '../db/data-map.ts';\n" +
        'export const used = pgTable;\nexport type Used = DataMap;\n';
      expect(await broken('src/sample/tables.ts', source)).toEqual([]);
    });

    it('tables.ts may not import a value from src/db/data-map.ts: data-map.ts imports every tables.ts', async () => {
      const value = "import { dataMap } from '../db/data-map.ts';\nexport const used = dataMap;\n";
      expect(await broken('src/sample/tables.ts', value)).toEqual(REFUSED_SYNTAX);
      // An inline type still loads the file at run time under type stripping.
      const inlineType =
        "import { type DataMap } from '../db/data-map.ts';\nexport type Used = DataMap;\n";
      expect(await broken('src/sample/tables.ts', inlineType)).toEqual(REFUSED_SYNTAX);
      const dynamic = "export const used = await import('../db/data-map.ts');\n";
      expect(await broken('src/sample/tables.ts', dynamic)).toEqual(REFUSED_SYNTAX);
    });

    it('code outside a module may not import its tables.ts, except src/db/data-map.ts', async () => {
      const source =
        "import { players } from '../players/tables.ts';\nexport const used = players;\n";
      expect(await broken('src/sample/service.ts', source)).toEqual(REFUSED);
      expect(await broken('src/http/sample.ts', source)).toEqual(REFUSED);
      expect(await broken('src/db/client.ts', source)).toEqual(REFUSED);
      // The merged data map is built from every module's entries.
      expect(await broken('src/db/data-map.ts', source)).toEqual([]);
    });
  });

  describe('handlers.ts and jobs.ts import neither queries nor tables', () => {
    it('handlers.ts may not import its own queries.ts', async () => {
      const source = "import { find } from './queries.ts';\nexport const used = find;\n";
      expect(await broken('src/sample/handlers.ts', source)).toEqual(REFUSED);
    });

    it('handlers.ts may not import its own tables.ts', async () => {
      const source = "import { things } from './tables.ts';\nexport const used = things;\n";
      expect(await broken('src/sample/handlers.ts', source)).toEqual(REFUSED);
    });

    it('jobs.ts may not import its own queries.ts or tables.ts', async () => {
      const queries = "import { find } from './queries.ts';\nexport const used = find;\n";
      const tables = "import { things } from './tables.ts';\nexport const used = things;\n";
      expect(await broken('src/sample/jobs.ts', queries)).toEqual(REFUSED);
      expect(await broken('src/sample/jobs.ts', tables)).toEqual(REFUSED);
    });

    it('handlers.ts imports its own service.ts', async () => {
      const source = "import { act } from './service.ts';\nexport const used = act;\n";
      expect(await broken('src/sample/handlers.ts', source)).toEqual([]);
    });
  });

  describe('index.ts imports no queries.ts', () => {
    it('index.ts may not import or re-export its own queries.ts', async () => {
      const reexport = "export { find } from './queries.ts';\n";
      const imported = "import { find } from './queries.ts';\nexport const used = find;\n";
      const dynamic = "export const used = await import('./queries.ts');\n";
      expect(await broken('src/sample/index.ts', reexport)).toEqual(REFUSED);
      expect(await broken('src/sample/index.ts', imported)).toEqual(REFUSED);
      expect(await broken('src/sample/index.ts', dynamic)).toEqual(REFUSED_SYNTAX);
    });

    it('index.ts exports from its own service.ts and tables.ts types', async () => {
      const source =
        "export { act } from './service.ts';\nexport type { Thing } from './tables.ts';\n";
      expect(await broken('src/sample/index.ts', source)).toEqual([]);
    });
  });

  it('better-auth is imported by src/identity/auth.ts and by nothing else (ADR 0106)', async () => {
    const source = "import { betterAuth } from 'better-auth';\nexport const used = betterAuth;\n";
    expect(await broken('src/identity/auth.ts', source)).toEqual([]);
    expect(await broken('src/identity/service.ts', source)).toEqual(REFUSED);
    expect(await broken('src/identity/queries.ts', source)).toEqual(REFUSED);
    const plugin =
      "import { bearer } from 'better-auth/plugins/bearer';\nexport const used = bearer;\n";
    expect(await broken('src/app.ts', plugin)).toEqual(REFUSED);
  });

  it('seed and tests are outside the boundaries', async () => {
    const source =
      "import { Client } from 'pg';\nimport { players } from '../src/players/tables.ts';\n" +
      "import { insertPlayer } from '../src/players/queries.ts';\n" +
      'export const used = [Client, players, insertPlayer];\n';
    expect(await broken('seed/sample.ts', source)).toEqual([]);
    expect(await broken('tests/sample.ts', source)).toEqual([]);
  });
});

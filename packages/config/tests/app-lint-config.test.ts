import { join } from 'node:path';
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

// Proves where the root config turns the app's rules on (ENG-09, ADR 0102). It reads the
// repository's own eslint.config.js, so a glob that stops matching fails here, not in review.

const root = join(import.meta.dirname, '..', '..', '..');
const eslint = new ESLint({ cwd: root });

async function severities(path: string) {
  const config = (await eslint.calculateConfigForFile(path)) as {
    rules?: Record<string, unknown>;
  };
  const level = (rule: string): unknown => {
    const setting = config.rules?.[rule];
    return Array.isArray(setting) ? setting[0] : setting;
  };
  return {
    tokens: level('repo/tokens-only-styles'),
    text: level('repo/i18n-only-text'),
    motion: level('repo/no-motion-in-stylesheet'),
  };
}

describe('who may import the fake server: ADR 0122', () => {
  const rules = [
    'no-restricted-imports',
    'no-restricted-syntax',
    '@typescript-eslint/no-require-imports',
  ];
  const refusals = async (path: string, code: string) => {
    const [result] = await eslint.lintText(code, { filePath: join(root, path) });
    return result?.messages.filter(({ ruleId }) => rules.includes(ruleId ?? '')).length;
  };
  const app = 'apps/mobile/src/features/dev/dev-screen.tsx';

  // The first lint loads every plugin and the types: 8 s on GitHub's runner, past a test's limit.
  beforeAll(async () => {
    await refusals(app, '');
  }, 60_000);

  it.each([
    "import { scenarios } from '@repo/contracts/fake';",
    "import { scenarios } from '../../mocks';",
    "import type { memorySecrets } from '../../mocks/memory-secrets';",
    "export * from '@repo/contracts/fake';",
    "void import('../../mocks');",
    "require('../../mocks');",
  ])('refuses %s in the app', async (code) => {
    expect(await refusals(app, code)).toBe(1);
  });

  it.each([
    ['apps/mobile/src/mocks/fake-transport.ts', "import '@repo/contracts/fake';"],
    ['apps/mobile/src/lib/api/client.suite.ts', "import '../../mocks/memory-secrets';"],
    ['apps/mobile/src/lib/api/client.test.ts', "import '../../mocks/fake-transport';"],
    [app, "import { endpoints } from '@repo/contracts';"],
  ])('allows %s: %s', async (path, code) => {
    expect(await refusals(path, code)).toBe(0);
  });
});

describe('the app lint rules: roadmap §7, CS-12', () => {
  it.each([
    'apps/mobile/src/app/index.tsx',
    'apps/mobile/src/app/+html.tsx',
    'apps/mobile/src/features/home/home-screen.tsx',
    'apps/mobile/src/theme/use-theme.ts',
    'apps/mobile/src/theme/legacy.js',
    'apps/mobile/src/app/_layout.tsx',
    'apps/mobile/src/app/(tabs)/_layout.tsx',
    'apps/mobile/src/design-system/theme/unistyles.ts',
    'apps/mobile/src/features/dev/dev-screen.tsx',
    'apps/mobile/src/features/dev/checks/hermes-probes.ts',
  ])('are all errors in %s', async (path) => {
    expect(await severities(path)).toEqual({ tokens: 2, text: 2, motion: 2 });
  });

  it('gives the admin console the i18n rule only: CMS-01 decides how it is styled', async () => {
    expect(await severities('apps/admin/src/app.tsx')).toMatchObject({
      tokens: undefined,
      text: 2,
    });
  });

  it.each([
    // Tests render and query literal text.
    'apps/mobile/src/lib/errors/errors.test.tsx',
    'apps/mobile/src/features/home/home-screen.test.tsx',
    'apps/admin/src/app.test.tsx',
    'apps/mobile/src/features/dev/helpers.test.js',
  ])('are off in %s', async (path) => {
    expect(await severities(path)).toMatchObject({ tokens: 0, text: 0 });
  });

  it.each([
    'packages/design-tokens/src/index.ts',
    'apps/api/src/server.ts',
    'apps/mobile/babel.config.js',
  ])('never reach %s', async (path) => {
    expect(await severities(path)).toEqual({
      tokens: undefined,
      text: undefined,
      motion: undefined,
    });
  });
});

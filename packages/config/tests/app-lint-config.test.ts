import { join } from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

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
  return { tokens: level('repo/tokens-only-styles'), text: level('repo/i18n-only-text') };
}

describe('the app lint rules: roadmap §7, CS-12', () => {
  it.each([
    'apps/mobile/src/app/index.tsx',
    'apps/mobile/src/app/+html.tsx',
    'apps/mobile/src/features/home/home-screen.tsx',
    'apps/mobile/src/theme/use-theme.ts',
    'apps/mobile/src/theme/legacy.js',
    // The smoke shell's files without literals, and its root layout, which carries one disable comment.
    'apps/mobile/src/smoke/run-checks.ts',
    'apps/mobile/src/smoke/lazy-skia-swatch.tsx',
    'apps/mobile/src/smoke/new-check.tsx',
    'apps/mobile/src/app/_layout.tsx',
  ])('are both errors in %s', async (path) => {
    expect(await severities(path)).toEqual({ tokens: 2, text: 2 });
  });

  it('gives the admin console the i18n rule only: CMS-01 decides how it is styled', async () => {
    expect(await severities('apps/admin/src/app.tsx')).toEqual({ tokens: undefined, text: 2 });
  });

  it.each([
    // Tests render and query literal text.
    'apps/mobile/src/smoke/results-list.test.tsx',
    'apps/mobile/src/features/home/home-screen.test.tsx',
    'apps/admin/src/app.test.tsx',
    'apps/mobile/src/smoke/helpers.test.js',
    // The FND-05 smoke shell's files that hold literals, until FE-01 replaces it.
    'apps/mobile/src/smoke/checks.ts',
    'apps/mobile/src/smoke/render-strip.tsx',
    'apps/mobile/src/smoke/results-list.tsx',
    'apps/mobile/src/smoke/skia-swatch.tsx',
    'apps/mobile/src/smoke/smoke-screen.tsx',
    'apps/mobile/src/unistyles.ts',
  ])('are off in %s', async (path) => {
    expect(await severities(path)).toEqual({ tokens: 0, text: 0 });
  });

  it.each([
    'packages/design-tokens/src/index.ts',
    'apps/api/src/server.ts',
    'apps/mobile/babel.config.js',
  ])('never reach %s', async (path) => {
    expect(await severities(path)).toEqual({ tokens: undefined, text: undefined });
  });
});

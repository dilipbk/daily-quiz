import { configDefaults, defineConfig } from 'vitest/config';

// One run from the root covers every package, so a new test file can't be left out of `pnpm verify`.
// `apps/mobile` runs its own tests on Jest.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          // Needs nothing but Node.
          name: 'unit',
          include: ['packages/*/{src,tests}/**/*.test.ts', 'apps/api/{src,tests}/**/*.test.ts'],
          exclude: [...configDefaults.exclude, '**/*.db.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          // The API on real Postgres, in Docker: one container per run, one database per file
          // (ADR 0065, D5 of BE-02). Without Docker the global setup fails the run.
          name: 'api-db',
          include: ['apps/api/tests/**/*.db.test.ts'],
          environment: 'node',
          globalSetup: ['apps/api/tests/db/global-setup.ts'],
          testTimeout: 30_000,
          // Each file's beforeAll clones the template, waiting out other files' clones on a busy runner.
          hookTimeout: 120_000,
        },
      },
      {
        test: {
          // The admin console, in a browser's DOM.
          name: 'admin',
          include: ['apps/admin/src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
        },
      },
    ],
  },
});

import { builtinModules } from 'node:module';
import base from '@repo/config/eslint';
import repo from '@repo/config/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';

const outsideTheEngine = [
  'node:*',
  'react',
  'react-native',
  'react-native/*',
  'expo',
  'expo-*',
  'vitest',
  'fast-check',
];
const outsideTheCore = ['**/types/**', '**/text/**', '**/fixtures/**', '@repo/content-blocks'];

// The API's feature modules (ADR 0091, decision 9). A module is a folder of apps/api/src that is
// not one of these; they hold what every module shares and are imported, never importing a module.
// src/jobs holds pg-boss's set-up (ADR 0055), not a feature; pg-boss is not pg.
const apiShared = ['db', 'http', 'rate-limit', 'observability', 'jobs'];
const apiSrc = 'apps/api/src';

/** pg: only queries.ts, tables.ts, src/db, src/rate-limit and migrate send SQL. */
const pgMessage = 'Only queries.ts, tables.ts, src/db and src/rate-limit import pg.';
const pgLibrary = {
  paths: [
    {
      name: 'pg',
      message: `${pgMessage} Take the Pool type from src/db/pool.ts.`,
    },
  ],
  patterns: [{ group: ['pg/*'], message: pgMessage }],
  specifier: '^pg(?:/|$)',
  message: pgMessage,
};

/** drizzle-orm: only queries.ts, tables.ts, src/db and src/rate-limit build SQL. */
const drizzleMessage = 'Only queries.ts, tables.ts, src/db and src/rate-limit import drizzle-orm.';
const drizzleLibrary = {
  patterns: [{ group: ['drizzle-orm', 'drizzle-orm/*'], message: drizzleMessage }],
  specifier: '^drizzle-orm(?:/|$)',
  message: drizzleMessage,
};

/** better-auth: one file holds the library, so replacing it touches one file (ADR 0106). */
const authMessage = 'Only src/identity/auth.ts imports better-auth.';
const authLibrary = {
  patterns: [{ group: ['better-auth', 'better-auth/*', '@better-auth/*'], message: authMessage }],
  specifier: '^@?better-auth(?:/|$)',
  message: authMessage,
};

/** Files that may import drizzle-orm and pg besides queries.ts and tables.ts, each with its reason. */
const sqlAllowed = [
  `${apiSrc}/db/**`, // the pools, the Drizzle client and the transaction helpers
  `${apiSrc}/rate-limit/**`, // the limiter's store, which sends its own statement (ADR 0094)
  `${apiSrc}/migrate.ts`, // migrate holds its own connection, as the migration role (ADR 0080)
];
/** Reads pg's DatabaseError to print migrate's failure (BE-20): pg, never drizzle-orm. */
const migrateOutput = `${apiSrc}/migrate-output.ts`;
const queriesAndTables = [`${apiSrc}/**/queries.ts`, `${apiSrc}/**/tables.ts`];

/** A module's file other than index.ts and tables.ts, reached from outside the module. */
const moduleInternals = {
  regex: String.raw`^(?:\.\.?/)+(?!(?:${apiShared.join('|')})/)[^./][^/]*/(?!(?:index|tables)\.ts$).+$`,
  message: 'Import another module through its index.ts (ADR 0091): its other files are its own.',
};

/** Another folder's tables.ts: only a tables.ts (a foreign key) or a queries.ts (a join) reads it. */
const otherTables = {
  regex: String.raw`^\.\.?/.*[^/]/tables\.ts$`,
  message: "Only a module's tables.ts and queries.ts import another module's tables.ts (ADR 0091).",
};

/** Queries and tables, the module's own included: a handler or a job calls its service. */
const anyQueriesOrTables = {
  regex: String.raw`(?:^|/)(?:queries|tables)\.ts$`,
  message: 'handlers.ts and jobs.ts call their service, never a query or a table (ADR 0091).',
};

/** A module's own queries.ts, from its index.ts: the public surface offers the service. */
const ownQueries = {
  regex: String.raw`^\./queries\.ts$`,
  message: "index.ts imports no queries.ts: it offers the module's service (ADR 0091).",
};

/**
 * A tables.ts takes only types from the merged data map: data-map.ts imports every tables.ts, so
 * a value import is a cycle at run time. An inline `type` specifier still loads the file once
 * types are stripped, so only `import type` passes.
 */
const dataMapFile = String.raw`(?:^|\/)db\/data-map\.ts$`;
const dataMapValues = [
  {
    selector: `ImportDeclaration[importKind!='type'][source.value=/${dataMapFile}/i]`,
    message: 'tables.ts takes only types from src/db/data-map.ts: `import type`, never a value.',
  },
  {
    selector: `ImportExpression[source.value=/${dataMapFile}/i]`,
    message: 'tables.ts takes only types from src/db/data-map.ts: `import type`, never a value.',
  },
];

/** The fake server: one import from the app's own code would ship it to players (ADR 0122). */
const fakeServer = {
  regex: String.raw`^(?:@repo/contracts/fake|\.\.?/(?:.*/)?mocks)(?:/|$)`,
  message:
    'Only src/mocks and tests import the fake server. src/lib/api loads it behind __DEV__ (ADR 0122).',
};

/** A regular expression's source as an esquery regex literal, whose end is the next bare `/`. */
const selectorRegex = (source) => `/${source.replaceAll('/', String.raw`\/`)}/i`;

/**
 * `no-restricted-imports` with these restrictions, and `no-restricted-syntax` holding the same
 * specifiers in the two forms that rule does not read: a dynamic `import()` and an `import()`
 * type. Both match without case, as the import rule does. An `import()` of anything but a string
 * literal is refused, since lint cannot read where it goes. A later entry for the same file
 * replaces both rules' options, so a file's extra selectors are passed in here.
 */
function restrictImports(restrictions, extraSyntax = []) {
  return {
    'no-restricted-imports': [
      'error',
      {
        paths: restrictions.flatMap((restriction) => restriction.paths ?? []),
        patterns: restrictions.flatMap((restriction) =>
          restriction.regex === undefined
            ? (restriction.patterns ?? [])
            : [{ regex: restriction.regex, message: restriction.message }],
        ),
      },
    ],
    'no-restricted-syntax': [
      'error',
      {
        selector: "ImportExpression[source.type!='Literal']",
        message: 'import() takes a string literal, so the module boundaries can read it.',
      },
      ...restrictions.map((restriction) => ({
        selector: `:matches(ImportExpression, TSImportType)[source.value=${selectorRegex(
          restriction.specifier ?? restriction.regex,
        )}]`,
        message: restriction.message,
      })),
      ...extraSyntax,
    ],
  };
}

export default defineConfig(
  // Generated by Expo: the native projects, caches and route types.
  globalIgnores(['apps/mobile/ios/', 'apps/mobile/android/', '**/.expo/', '**/expo-env.d.ts']),
  // Session worktrees: whole checkouts of this repository under the root one. Each lints itself;
  // a run from the root that walks them all runs out of memory.
  globalIgnores(['.claude/']),
  base,
  {
    languageOptions: {
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    // Babel, Jest and pnpm load these config files as CommonJS.
    files: ['apps/mobile/*.config.js', '.pnpmfile.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'writable', require: 'readonly' },
    },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Graders and scoring are pure (ENG-02): no clock, no randomness, no locale, no platform, no module state.
    files: ['packages/quiz-engine/src/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', 'Date', 'Intl', 'performance', 'crypto', 'globalThis'],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'CallExpression[callee.property.name=/^(toLocaleLowerCase|toLocaleUpperCase|toLocaleString|localeCompare)$/]',
          message: 'The engine never reads the environment locale.',
        },
        {
          selector:
            'Program > VariableDeclaration[kind!="const"], Program > ExportNamedDeclaration > VariableDeclaration[kind!="const"]',
          message: 'No module-level mutable state.',
        },
        {
          selector:
            'Program > VariableDeclaration > VariableDeclarator > NewExpression[callee.name=/^(Map|Set|WeakMap|WeakSet)$/]',
          message: 'No module-level caches.',
        },
      ],
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: outsideTheEngine, message: 'The engine is pure TypeScript.' }] },
      ],
    },
  },
  {
    // The core knows no question type: a sixth type must not need an edit here.
    files: ['packages/quiz-engine/src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [...outsideTheEngine, ...outsideTheCore],
              message: 'The core imports no question type, text helper or fixture.',
            },
          ],
        },
      ],
    },
  },
  {
    // The validator is pure (CT-02): only src/node reads files, the clock, the environment or the machine's locale.
    files: ['packages/content-tools/src/**/*.ts'],
    ignores: ['packages/content-tools/src/node/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        'Date',
        'Intl',
        'process',
        'performance',
        'crypto',
        'globalThis',
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: 'Rules are pure: the same file, the same issues.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*', ...builtinModules, ...builtinModules.map((name) => `${name}/*`)],
              message: 'Only src/node reaches Node.',
            },
          ],
        },
      ],
    },
  },
  {
    // Sorting and case folding never read the environment locale, in src/node too.
    files: ['packages/content-tools/src/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'CallExpression[callee.property.name=/^(toLocaleLowerCase|toLocaleUpperCase|toLocaleString|localeCompare)$/]',
          message: 'Never read the environment locale: compare code units, pass the locale in.',
        },
      ],
    },
  },
  {
    // Styles take colours, spacing, radii and typography from @repo/design-tokens, and text
    // that reaches the user comes from i18n (roadmap §7, CS-12, ADR 0102).
    files: ['apps/mobile/src/**/*.{ts,tsx,js,jsx}'],
    plugins: { repo },
    rules: {
      'repo/tokens-only-styles': 'error',
      'repo/i18n-only-text': 'error',
      'repo/no-motion-in-stylesheet': 'error',
    },
  },
  {
    files: ['apps/mobile/src/**/*.{ts,tsx,js,jsx}'],
    ignores: ['apps/mobile/src/mocks/**', '**/*.{test,suite}.*'],
    rules: restrictImports([fakeServer]),
  },
  {
    // The admin console's copy goes through i18n too (L10N-01). How it is styled is CMS-01's
    // call: React Admin's MUI theme and its `sx` spacing numbers don't fit the tokens rule.
    files: ['apps/admin/src/**/*.{ts,tsx,js,jsx}'],
    plugins: { repo },
    rules: { 'repo/i18n-only-text': 'error' },
  },
  {
    // Tests render and query literal text.
    files: ['apps/{mobile,admin}/src/**/*.test.{ts,tsx,js,jsx}'],
    plugins: { repo },
    rules: { 'repo/tokens-only-styles': 'off', 'repo/i18n-only-text': 'off' },
  },
  {
    // The gallery's samples are data for a development-only route, the boards' own strings.
    files: ['apps/mobile/src/features/gallery/**'],
    plugins: { repo },
    rules: { 'repo/i18n-only-text': 'off' },
  },
  {
    // Every file of the API's source: no SQL library, no module's internals, no other's table.
    // apps/api/seed (the one writer outside a module) and apps/api/tests are outside src, so
    // outside these rules.
    files: [`${apiSrc}/**/*.ts`],
    rules: restrictImports([authLibrary, pgLibrary, drizzleLibrary, moduleInternals, otherTables]),
  },
  {
    files: sqlAllowed,
    rules: restrictImports([authLibrary, moduleInternals, otherTables]),
  },
  {
    files: [migrateOutput],
    rules: restrictImports([authLibrary, drizzleLibrary, moduleInternals, otherTables]),
  },
  {
    // A module's tables.ts and queries.ts may read another's tables; the merged data map reads
    // every module's entries, and a tables.ts takes the DataMap type from it.
    files: [...queriesAndTables, `${apiSrc}/db/data-map.ts`],
    rules: restrictImports([authLibrary, moduleInternals]),
  },
  {
    files: [`${apiSrc}/**/tables.ts`],
    rules: restrictImports([authLibrary, moduleInternals], dataMapValues),
  },
  {
    files: [`${apiSrc}/*/index.ts`],
    rules: restrictImports([
      authLibrary,
      pgLibrary,
      drizzleLibrary,
      moduleInternals,
      otherTables,
      ownQueries,
    ]),
  },
  {
    files: [`${apiSrc}/*/handlers.ts`, `${apiSrc}/*/jobs.ts`],
    rules: restrictImports([
      authLibrary,
      pgLibrary,
      drizzleLibrary,
      moduleInternals,
      anyQueriesOrTables,
    ]),
  },
  {
    files: [`${apiSrc}/identity/auth.ts`],
    rules: restrictImports([pgLibrary, drizzleLibrary, moduleInternals, otherTables]),
  },
);

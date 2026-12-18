const preset = require('jest-expo/jest-preset');

// Better Auth and what it imports, the Intl polyfills and Sentry ship as ES modules, some as
// .mjs, so Babel must compile them too.
const esmOnly = [
  '@better-auth',
  'better-auth',
  'better-call',
  '@better-fetch',
  'nanostores',
  '@formatjs',
  'intl-messageformat',
  '@sentry',
];
const [babelJest, babelOptions] = preset.transform['\\.[jt]sx?$'];
// Compiled by the React Compiler, as in the app: what it keeps between renders can be a fault.
const babel = [
  babelJest,
  { ...babelOptions, caller: { ...babelOptions.caller, supportsReactCompiler: true } },
];

// What .env.local gives a real run (src/lib/env.ts).
require('node:process').env.EXPO_PUBLIC_API_URL = 'http://localhost:8787';

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // A broken watchman made Jest print no results and exit 0. Crawl with node instead.
  watchman: false,
  // Mocks first, then the same theme registration the app's entry file runs.
  setupFiles: [
    'react-native-unistyles/mocks',
    'react-native-gesture-handler/jestSetup',
    './src/jest-setup.ts',
    './src/design-system/theme/unistyles.ts',
  ],
  transform: { ...preset.transform, '\\.[jt]sx?$': babel, '\\.mjs$': babel },
  transformIgnorePatterns: preset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('(.pnpm|', `(.pnpm|${esmOnly.join('|')}|`),
  ),
};

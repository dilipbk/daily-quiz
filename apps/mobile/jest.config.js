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
const babel = preset.transform['\\.[jt]sx?$'];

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
    './src/jest-setup.ts',
    './src/design-system/theme/unistyles.ts',
  ],
  transform: { ...preset.transform, '\\.mjs$': babel },
  transformIgnorePatterns: preset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('(.pnpm|', `(.pnpm|${esmOnly.join('|')}|`),
  ),
};

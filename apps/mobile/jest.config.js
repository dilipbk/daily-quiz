const preset = require('jest-expo/jest-preset');

// Better Auth and what it imports ship as ES modules only, some as .mjs, so Babel must compile
// them too.
const esmOnly = ['@better-auth', 'better-auth', 'better-call', '@better-fetch', 'nanostores'];
const babel = preset.transform['\\.[jt]sx?$'];

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Mocks first, then the same theme registration the app's entry file runs.
  setupFiles: ['react-native-unistyles/mocks', './src/unistyles.ts'],
  transform: { ...preset.transform, '\\.mjs$': babel },
  transformIgnorePatterns: preset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('(.pnpm|', `(.pnpm|${esmOnly.join('|')}|`),
  ),
};

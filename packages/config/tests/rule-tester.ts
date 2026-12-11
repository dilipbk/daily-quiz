import { createRequire } from 'node:module';
import { RuleTester, type Linter } from 'eslint';
import { describe, it } from 'vitest';

// RuleTester calls these hooks to name and run its cases; without them it reaches for Mocha's globals.
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

// The parser is loaded without its types on purpose. An `import` from typescript-eslint pulls
// its types, and TypeScript's own, into this package's program, and type-aware lint then builds
// that program too: CI's ~2 GB heap ran out on that alone (ENG-09, PR #137).
const { parser } = createRequire(import.meta.url)('typescript-eslint') as {
  parser: Linter.Parser;
};

/** A RuleTester that parses TypeScript with JSX, as the app's `.tsx` files are. */
export const ruleTester = new RuleTester({
  languageOptions: {
    parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

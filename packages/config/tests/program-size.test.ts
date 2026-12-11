import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// Type-aware lint builds this package's whole TypeScript program, and CI's heap is about 2 GB.
// Importing typescript-eslint (or typescript) in a test pulled the compiler's own types into
// the program, and lint ran out of memory on CI (ENG-09, PR #137). Load such packages with
// createRequire, without their types, as tests/rule-tester.ts does.

const packageDir = join(import.meta.dirname, '..');
const tsc = join(packageDir, '..', '..', 'node_modules', 'typescript', 'bin', 'tsc');

it("keeps the TypeScript compiler's own types out of this package's program", () => {
  const files = execFileSync(process.execPath, [tsc, '--noEmit', '--listFilesOnly'], {
    cwd: packageDir,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((file) => file !== '');

  expect(files.filter((file) => file.endsWith('/typescript/lib/typescript.d.ts'))).toEqual([]);
  expect(files.length).toBeLessThan(300);
}, 30_000);

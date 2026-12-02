import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Reads the package's own files, so it is compiled with Node's types (see ./tsconfig.json).
// It guards what the type checker can't see: which files may reach Node.

interface Manifest {
  dependencies?: Record<string, string>;
  exports?: Record<string, string>;
}

const packageDir = join(import.meta.dirname, '..', '..');
const srcDir = join(packageDir, 'src');

const manifest = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8')) as Manifest;

/** Every TypeScript file under src, relative to src with forward slashes. */
const sources = readdirSync(srcDir, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.ts'))
  .map((file) => file.split(/[\\/]/).join('/'))
  .map((path) => ({ path, source: readFileSync(join(srcDir, path), 'utf8') }));

const outsideNode = sources.filter((file) => !file.path.startsWith('node/'));

/** Every module a file imports or re-exports from: static, side-effect and dynamic imports. */
const specifiersOf = (source: string): string[] =>
  [...source.matchAll(/\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(
    (match) => match[1] ?? '',
  );

describe('package boundaries', () => {
  // Review items 2 and 3: only validateQuestion approves a file for buildEngineQuestion, and the
  // builder the rules use on a file that may have errors stays inside the package.
  it('neither entry point exports the internal builder or the approval', async () => {
    const internal = ['buildForRules', 'approveForBuild'];
    // The names are real: build.ts has both, so a rename can't leave this test checking nothing.
    expect(Object.keys(await import('../../src/build.ts'))).toEqual(
      expect.arrayContaining(internal),
    );
    const pure = Object.keys(await import('../../src/index.ts'));
    const node = Object.keys(await import('../../src/node/index.ts'));
    expect(pure).toContain('buildEngineQuestion');
    for (const name of internal) {
      expect(pure).not.toContain(name);
      expect(node).not.toContain(name);
    }
  });

  it('no file under src outside src/node imports node:', () => {
    expect(outsideNode.map((file) => file.path)).toContain('issues.ts');

    for (const { path, source } of outsideNode) {
      const found = specifiersOf(source).filter((specifier) => specifier.startsWith('node:'));
      expect(found, path).toEqual([]);
    }
  });

  it('nothing outside src/node imports from src/node', () => {
    for (const { path, source } of outsideNode) {
      const found = specifiersOf(source).filter(
        (specifier) => /(?:^|\/)node(?:\/|$)/.test(specifier) && specifier.startsWith('.'),
      );
      expect(found, path).toEqual([]);
    }
  });

  it('the package depends on exactly the six runtime packages above', () => {
    expect(Object.keys(manifest.dependencies ?? {}).sort()).toEqual([
      '@repo/content-blocks',
      '@repo/contracts',
      '@repo/game-rules',
      '@repo/quiz-engine',
      'yaml',
      'zod',
    ]);
  });

  it('every export target exists', () => {
    expect(Object.keys(manifest.exports ?? {}).sort()).toEqual(['.', './node']);
    for (const target of Object.values(manifest.exports ?? {})) {
      expect(() => readFileSync(join(packageDir, target), 'utf8'), target).not.toThrow();
    }
  });
});

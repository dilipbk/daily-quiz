import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { BankFile, BankFileKind, Issue } from '../index.ts';

// The walk over a content root (format decision A): the folder decides the kind of a file. Only
// `.yaml` is read. A `.yml` file, or a `.yaml` outside the layout, is a stray that gets no further
// check. Anything else (`README.md`), and every name that starts with a dot (`.DS_Store`, `.git`),
// is skipped. A symbolic link under the root is never followed: it is a stray, because a linked
// folder skipped in silence would print "0 files" and pass `--ready`. A root that is itself a link
// is read as the folder it points to.

/** A file that looks like content but has no kind: reported, and checked no further. */
export interface Stray {
  /** From the content root, with forward slashes. */
  readonly path: string;
  readonly issue: Issue;
}

export interface ContentFolder {
  /** Every file with a kind, in code-unit order of its path. */
  readonly files: BankFile[];
  /** In code-unit order of their paths. */
  readonly strays: Stray[];
}

const layout =
  'questions/<domain>/<id>.yaml, quizzes/<id>.yaml, collections/<slug>.yaml or dailies/<date>.yaml';

/** The folders that hold one kind of set file each, directly. */
const setFolders: ReadonlyMap<string, BankFileKind> = new Map([
  ['quizzes', 'quiz'],
  ['collections', 'collection'],
  ['dailies', 'daily'],
]);

const byCodeUnits = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const strayIssue = (message: string): Issue => ({
  code: 'file.unknown_kind',
  severity: 'error',
  path: [],
  message,
  rules: [],
  line: 1,
  column: 1,
});

type Placement = { kind: BankFileKind } | { stray: string } | undefined;

/** What a file's place in the root makes it: a kind, a stray with its reason, or nothing to read. */
function classify(segments: readonly string[]): Placement {
  const name = segments.at(-1) ?? '';
  const lower = name.toLowerCase();
  const dot = name.lastIndexOf('.');
  // `.yml`, and `.YAML` or `.Yaml`: meant as content, so never skipped in silence.
  if (lower.endsWith('.yml') || (lower.endsWith('.yaml') && !name.endsWith('.yaml'))) {
    return { stray: `Only ".yaml" files are read: rename this one "${name.slice(0, dot)}.yaml".` };
  }
  if (!name.endsWith('.yaml')) return undefined;

  const [folder = ''] = segments;
  if (folder === 'questions' && segments.length === 3) return { kind: 'question' };
  const kind = setFolders.get(folder);
  if (kind !== undefined && segments.length === 2) return { kind };
  return {
    stray: `This file is outside the content layout: ${layout}. Move it there, or out of the content folder.`,
  };
}

/** Reads with the path from the root in any error, so a failure names the file. */
async function reading<T>(relative: string, read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read "${relative === '' ? '.' : relative}": ${reason}`, {
      cause: error,
    });
  }
}

const linkMessage =
  'This is a symbolic link; content:validate does not follow links. Point the command at the real folder.';

/** What the walk finds under the root, as path segments from it. */
interface Found {
  readonly files: string[][];
  readonly links: string[][];
}

/** Adds every regular file and every symbolic link under `segments` to `found`. */
async function walk(root: string, segments: readonly string[], found: Found): Promise<void> {
  const entries = await reading(segments.join('/'), () =>
    readdir(join(root, ...segments), { withFileTypes: true }),
  );
  for (const entry of entries.sort((a, b) => byCodeUnits(a.name, b.name))) {
    if (entry.name.startsWith('.')) continue;
    const next = [...segments, entry.name];
    if (entry.isSymbolicLink()) found.links.push(next);
    else if (entry.isDirectory()) await walk(root, next, found);
    else if (entry.isFile()) found.files.push(next);
  }
}

const byPath = (a: { path: string }, b: { path: string }): number => byCodeUnits(a.path, b.path);

/**
 * Walks a content root and classifies each file by its place: `questions/<domain>/<name>.yaml`,
 * `quizzes/<name>.yaml`, `collections/<name>.yaml` and `dailies/<name>.yaml`. Content files are
 * read as UTF-8, a byte order mark kept for `readYaml`. Paths run from the root, joined with "/".
 */
export async function loadContentFolder(root: string): Promise<ContentFolder> {
  const files: BankFile[] = [];
  const strays: Stray[] = [];
  const found: Found = { files: [], links: [] };
  await walk(root, [], found);
  for (const segments of found.links) {
    strays.push({ path: segments.join('/'), issue: strayIssue(linkMessage) });
  }
  for (const segments of found.files) {
    const placement = classify(segments);
    if (placement === undefined) continue;
    const path = segments.join('/');
    if ('stray' in placement) {
      strays.push({ path, issue: strayIssue(placement.stray) });
      continue;
    }
    const text = await reading(path, () => readFile(join(root, ...segments), 'utf8'));
    files.push({ path, kind: placement.kind, text });
  }
  // The walk goes folder by folder, which puts "arts/b" before "arts-literature/a"; the paths
  // themselves sort the other way, by code units.
  return { files: files.sort(byPath), strays: strays.sort(byPath) };
}

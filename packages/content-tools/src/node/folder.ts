import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { byCodeUnits } from '../helpers.ts';
import { contentPolicy, tooLarge } from '../index.ts';
import type { BankFile, BankFileKind, FileProblem, Issue } from '../index.ts';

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

/** The offset of the first byte that is not well-formed UTF-8, or -1 (the WHATWG decoder's rules). */
function firstBadByte(bytes: Uint8Array): number {
  let at = 0;
  while (at < bytes.length) {
    const lead = bytes[at] ?? 0;
    if (lead < 0x80) {
      at += 1;
      continue;
    }
    let follow = 0;
    let low = 0x80;
    let high = 0xbf;
    if (lead >= 0xc2 && lead <= 0xdf) {
      follow = 1;
    } else if (lead >= 0xe0 && lead <= 0xef) {
      follow = 2;
      if (lead === 0xe0) low = 0xa0;
      if (lead === 0xed) high = 0x9f;
    } else if (lead >= 0xf0 && lead <= 0xf4) {
      follow = 3;
      if (lead === 0xf0) low = 0x90;
      if (lead === 0xf4) high = 0x8f;
    } else {
      return at;
    }
    for (let step = 1; step <= follow; step += 1) {
      const next = bytes[at + step];
      if (next === undefined || next < low || next > high) return at;
      low = 0x80;
      high = 0xbf;
    }
    at += follow + 1;
  }
  return -1;
}

/** Strict decoding keeps a byte order mark, which `readYaml` skips itself. */
const strict = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** Where the first bad byte is: the line and the column of the character it would have been. */
function badBytePlace(bytes: Uint8Array): { line: number; column: number } {
  const at = firstBadByte(bytes);
  if (at < 0) return { line: 1, column: 1 };
  const before = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes.subarray(0, at));
  const lines = before.replace(/^\uFEFF/u, '').split('\n');
  return { line: lines.length, column: (lines.at(-1) ?? '').length + 1 };
}

/** The OS error code of a failed read, as "EACCES", else "unknown error". */
const osCode = (error: unknown): string => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : 'unknown error';
};

const unreadable = (error: unknown): FileProblem => ({
  code: 'file.unreadable',
  message: `This file could not be read (${osCode(error)}). Check that it exists and that its permissions allow reading.`,
});

/**
 * One content file's text, or the reason it has none. The size is checked first, so a file over
 * the limit is never read; the bytes are decoded strictly, so a Latin-1 "é" is not swallowed as a
 * replacement character. A file that cannot be read is a problem of its own, not an abort.
 */
async function readContent(full: string): Promise<{ text: string } | { problem: FileProblem }> {
  let bytes: Uint8Array;
  try {
    const { size } = await stat(full);
    if (size > contentPolicy.maxFileBytes) return { problem: tooLarge(size) };
    bytes = await readFile(full);
  } catch (error) {
    return { problem: unreadable(error) };
  }
  // The file may have grown between the two calls.
  if (bytes.length > contentPolicy.maxFileBytes) return { problem: tooLarge(bytes.length) };
  try {
    return { text: strict.decode(bytes) };
  } catch {
    return {
      problem: {
        code: 'file.not_utf8',
        message: 'This file is not valid UTF-8, so its text cannot be read. Save it as UTF-8.',
        ...badBytePlace(bytes),
      },
    };
  }
}

const linkMessage =
  'This is a symbolic link; content:validate does not follow links. Point the command at the real folder.';

/** What the walk finds under the root, as path segments from it. */
interface Found {
  readonly files: string[][];
  readonly links: string[][];
  /** Folders that could not be listed, with the OS error code. */
  readonly unreadable: { segments: string[]; code: string }[];
}

/** Adds every regular file and every symbolic link under `segments` to `found`. */
async function walk(root: string, segments: readonly string[], found: Found): Promise<void> {
  let entries;
  try {
    entries = await readdir(join(root, ...segments), { withFileTypes: true });
  } catch (error) {
    // One folder that cannot be listed is reported, and the walk goes on with the rest.
    found.unreadable.push({ segments: [...segments], code: osCode(error) });
    return;
  }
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
 * read as strict UTF-8, a byte order mark kept for `readYaml`; one that is over the size limit,
 * unreadable or not UTF-8 comes with a `problem` and no text. Paths run from the root, joined with "/".
 */
export async function loadContentFolder(root: string): Promise<ContentFolder> {
  const files: BankFile[] = [];
  const strays: Stray[] = [];
  const found: Found = { files: [], links: [], unreadable: [] };
  await walk(root, [], found);
  for (const segments of found.links) {
    strays.push({ path: segments.join('/'), issue: strayIssue(linkMessage) });
  }
  for (const { segments, code } of found.unreadable) {
    strays.push({
      path: segments.length === 0 ? '.' : segments.join('/'),
      issue: {
        ...strayIssue(
          `This folder could not be read (${code}). Check that it exists and that its permissions allow reading.`,
        ),
        code: 'file.unreadable',
      },
    });
  }
  for (const segments of found.files) {
    const placement = classify(segments);
    if (placement === undefined) continue;
    const path = segments.join('/');
    if ('stray' in placement) {
      strays.push({ path, issue: strayIssue(placement.stray) });
      continue;
    }
    const content = await readContent(join(root, ...segments));
    files.push({
      path,
      kind: placement.kind,
      text: 'text' in content ? content.text : '',
      ...('problem' in content ? { problem: content.problem } : {}),
    });
  }
  // The walk goes folder by folder, which puts "arts/b" before "arts-literature/a"; the paths
  // themselves sort the other way, by code units.
  return { files: files.sort(byPath), strays: strays.sort(byPath) };
}

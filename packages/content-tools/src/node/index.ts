// The Node entry (CT-02): the folder walker and `content:validate`. Only src/node reads files, the
// clock or the environment; everything it checks with comes from the pure entry.
import { stat } from 'node:fs/promises';
import { parseLocalDate } from '@repo/game-rules';
import type { LocalDate } from '@repo/game-rules';
import { byCodeUnits } from '../helpers.ts';
import { validateBank } from '../index.ts';
import { loadContentFolder } from './folder.ts';
import { formatReport } from './format.ts';
import type { ReportedFile } from './format.ts';

export { loadContentFolder } from './folder.ts';
export type { ContentFolder, Stray } from './folder.ts';

export interface ValidateIo {
  out(line: string): void;
  err(line: string): void;
  /** Milliseconds since the epoch: today, when no `--today` is given, is its UTC date. */
  now(): number;
}

export type ExitCode = 0 | 1 | 2;

const usage = 'Usage: content:validate [root=content] [--ready] [--today YYYY-MM-DD]';

interface Options {
  readonly root: string;
  readonly ready: boolean;
  readonly today: string | undefined;
}

type Parsed = { options: Options } | { help: true } | { error: string };

function parseArguments(argv: readonly string[]): Parsed {
  const roots: string[] = [];
  let ready = false;
  let today: string | undefined;
  for (let at = 0; at < argv.length; at += 1) {
    const argument = argv[at] ?? '';
    if (argument === '--help' || argument === '-h') return { help: true };
    // `pnpm content:validate -- <args>` hands the `--` through.
    if (argument === '--') continue;
    if (argument === '--ready') {
      ready = true;
    } else if (argument === '--today' || argument.startsWith('--today=')) {
      const value = argument === '--today' ? argv[(at += 1)] : argument.slice('--today='.length);
      if (value === undefined || value === '') return { error: 'Give --today a date: YYYY-MM-DD.' };
      today = value;
    } else if (argument.startsWith('-')) {
      return { error: `Unknown option "${argument}".` };
    } else {
      roots.push(argument);
    }
  }
  if (roots.length > 1) return { error: `Give one content root, not ${String(roots.length)}.` };
  return { options: { root: roots[0] ?? 'content', ready, today } };
}

function dateOf(written: string | undefined, now: number): LocalDate | { error: string } {
  if (written === undefined) return parseLocalDate(new Date(now).toISOString().slice(0, 10));
  try {
    return parseLocalDate(written);
  } catch {
    return { error: `--today "${written}" is not a calendar date. Write it as YYYY-MM-DD.` };
  }
}

async function isFolder(root: string): Promise<boolean | undefined> {
  try {
    return (await stat(root)).isDirectory();
  } catch {
    return undefined;
  }
}

const byPath = (a: ReportedFile, b: ReportedFile): number => byCodeUnits(a.path, b.path);

/**
 * `content:validate [root=content] [--ready] [--today YYYY-MM-DD]`: validates every file under the
 * root and prints one line per issue, then a summary (see ./format.ts). Exits 1 on any error, or,
 * with `--ready`, when any file is below `ready`, or when the root holds no content file (strays
 * don't count); warnings never fail. Exits 2 on a usage error, a
 * root that is not a folder, or an exception, which is printed as `Internal error: <message>`.
 */
export async function runValidate(argv: string[], io: ValidateIo): Promise<ExitCode> {
  try {
    const parsed = parseArguments(argv);
    if ('help' in parsed) {
      io.out(usage);
      return 0;
    }
    if ('error' in parsed) {
      io.err(parsed.error);
      io.err(usage);
      return 2;
    }
    const { root, ready } = parsed.options;
    const today = dateOf(parsed.options.today, io.now());
    if (typeof today !== 'string') {
      io.err(today.error);
      io.err(usage);
      return 2;
    }
    const folder = await isFolder(root);
    if (folder !== true) {
      io.err(
        folder === undefined ? `No content folder at "${root}".` : `"${root}" is not a folder.`,
      );
      io.err(usage);
      return 2;
    }

    const { files, strays } = await loadContentFolder(root);
    const report = validateBank({ files }, { today });
    const reported: ReportedFile[] = [
      ...report.files,
      ...strays.map(({ path, issue }) => ({ path, level: 'invalid' as const, issues: [issue] })),
    ].sort(byPath);
    for (const line of formatReport(reported)) io.out(line);
    // A wrong root passes every check on nothing, with or without `--ready`.
    if (files.length === 0) {
      io.out(`No content files under ${root}.`);
      return 1;
    }

    const issues = reported.flatMap((file) => file.issues);
    if (issues.some((issue) => issue.severity === 'error')) return 1;
    if (ready && reported.some((file) => file.level !== 'ready')) return 1;
    return 0;
  } catch (error) {
    io.err(`Internal error: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
}

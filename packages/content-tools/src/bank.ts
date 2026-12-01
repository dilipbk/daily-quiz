import type { LocalDate } from '@repo/game-rules';
import { buildForRules } from './build.ts';
import { levelOf } from './issues.ts';
import type { Issue, IssueCode, Level, Severity } from './issues.ts';
import { valueAt } from './path.ts';
import { contentPolicy } from './policy.ts';
import type { Path } from './path.ts';
import {
  nearNeighbours,
  neighbourCandidates,
  neighbourIndex,
  toleranceEntries,
} from './rules/neighbours.ts';
import { validateQuestion } from './rules/question.ts';
import { collectionRules, dailyIndex, dailyRules, quizRules } from './rules/sets.ts';
import type { DailyEntry, QuestionLookup } from './rules/sets.ts';
import type { QuestionFile } from './schemas.ts';
import { validateCollection, validateDaily, validateQuiz } from './set-schemas.ts';
import type { CollectionFile, DailyFile, QuizFile, SetValidation } from './set-schemas.ts';
import { codePointLength } from './text.ts';
import { answersAsWritten, comparableAnswer, typeMap } from './types.ts';
import { readYaml, refusedReading } from './yaml.ts';
import type { YamlReading } from './yaml.ts';

// The whole bank at once: each question file read and validated on its own, then the rules that
// compare files (TX-10, EG-12, lint (a)), then each issue placed at its line and column. Nothing
// here reads a disk: the folder walker hands the files in. Files come out in path order and issues
// in place order, both compared in code units, so two runs on two machines print the same.

export type BankFileKind = 'question' | 'quiz' | 'collection' | 'daily';

/** Why a loader could not hand over a file's text: the file is reported with this alone. */
export interface FileProblem {
  readonly code: 'file.not_utf8' | 'file.too_large' | 'file.unreadable';
  readonly message: string;
  /** Where the problem is in the file; the top when absent. */
  readonly line?: number;
  readonly column?: number;
}

/** The refusal of a file over `contentPolicy.maxFileBytes`; the loader gives it for a file it did not read. */
export const tooLarge = (bytes: number): FileProblem => ({
  code: 'file.too_large',
  message: `This file is ${String(bytes)} bytes, over the limit of ${String(contentPolicy.maxFileBytes)}. Split the content into more files.`,
});

export interface BankFile {
  /** From the content root, with forward slashes: `questions/geography/example-capital-canberra.yaml`. */
  readonly path: string;
  readonly kind: BankFileKind;
  readonly text: string;
  /** Set by a loader that could not read the file's text (then `text` is ignored). */
  readonly problem?: FileProblem;
}

export interface BankFileReport {
  path: string;
  kind: BankFileKind;
  level: Level;
  /** Each with its `line` and `column`, sorted by line, then column, then code. */
  issues: Issue[];
}

export interface BankReport {
  /** Sorted by path, in code units. */
  files: BankFileReport[];
}

export interface BankContext {
  /** The day of the check, as `validateQuestion` takes it. */
  readonly today: LocalDate;
}

/** One question file once read: its YAML (its value when clean, and its places), and its file once valid. */
interface Reading {
  readonly source: BankFile;
  readonly yaml: YamlReading;
  readonly file: QuestionFile | undefined;
  readonly issues: readonly Issue[];
}

/** A rule across the bank: one list of issues per reading, in the readings' order. */
type BankRule = (readings: readonly Reading[]) => Issue[][];

const issue = (
  code: IssueCode,
  severity: Severity,
  rules: readonly string[],
  path: Path,
  message: string,
): Issue => ({ code, severity, path, message, rules: [...rules] });

const quoted = (text: string): string => `"${text}"`;

const byCodeUnits = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const byPlace = (a: Issue, b: Issue): number =>
  (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0) || byCodeUnits(a.code, b.code);

/** The size of a text in UTF-8 bytes, counted without encoding it. */
function utf8Length(text: string): number {
  let bytes = 0;
  for (let at = 0; at < text.length; at += 1) {
    const unit = text.charCodeAt(at);
    if (unit < 0x80) bytes += 1;
    else if (unit < 0x800) bytes += 2;
    else if (unit >= 0xd800 && unit < 0xdc00 && at + 1 < text.length) {
      bytes += 4; // a surrogate pair is one four-byte character
      at += 1;
    } else bytes += 3;
  }
  return bytes;
}

/** The file read as YAML, unless the loader had a problem with it or it is over the size limit. */
function readFileYaml(source: BankFile): YamlReading {
  const problem =
    source.problem ??
    (source.text.length * 3 > contentPolicy.maxFileBytes &&
    utf8Length(source.text) > contentPolicy.maxFileBytes
      ? tooLarge(utf8Length(source.text))
      : undefined);
  if (problem === undefined) return readYaml(source.text);
  return refusedReading({
    code: problem.code,
    severity: 'error',
    path: [],
    message: problem.message,
    rules: [],
    line: problem.line ?? 1,
    column: problem.column ?? 1,
  });
}

function readQuestion(source: BankFile, context: BankContext): Reading {
  const yaml = readFileYaml(source);
  if (yaml.issues.length > 0) return { source, yaml, file: undefined, issues: yaml.issues };
  const { file, issues } = validateQuestion(yaml.value, context);
  return { source, yaml, file, issues };
}

/** A field of the file as read, when it is text: identity rules run even on a file that fails. */
const textAt = (value: unknown, field: string): string | undefined => {
  const found = valueAt(value, [field]);
  return typeof found === 'string' ? found : undefined;
};

// TX-10: one file per question, named by its id, in its domain's folder.

const nameMismatches: BankRule = (readings) =>
  readings.map(({ source, yaml }) => {
    const id = textAt(yaml.value, 'id');
    const domain = textAt(yaml.value, 'domain');
    const slash = source.path.lastIndexOf('/');
    const folder = source.path.slice(0, Math.max(slash, 0));
    const name = source.path.slice(slash + 1);
    const issues: Issue[] = [];
    if (id !== undefined && name !== `${id}.yaml`) {
      issues.push(
        issue(
          'file.name_mismatch',
          'error',
          ['TX-10'],
          ['id'],
          `This file is named ${quoted(name)}, and its id is ${quoted(id)}. Rename the file ${quoted(`${id}.yaml`)}.`,
        ),
      );
    }
    if (domain !== undefined && folder !== `questions/${domain}`) {
      issues.push(
        issue(
          'file.name_mismatch',
          'error',
          ['TX-10'],
          ['domain'],
          `This file is in ${quoted(`${folder}/`)}, and its domain is ${quoted(domain)}. Move it to ${quoted(`questions/${domain}/`)}.`,
        ),
      );
    }
    return issues;
  });

/** Every file after the first with an id, in path order, names the first. */
const duplicateIds: BankRule = (readings) => {
  const first = new Map<string, string>();
  return readings.map(({ source, yaml }) => {
    const id = textAt(yaml.value, 'id');
    if (id === undefined) return [];
    const earlier = first.get(id);
    if (earlier === undefined) {
      first.set(id, source.path);
      return [];
    }
    return [
      issue(
        'id.duplicate',
        'error',
        ['TX-10'],
        ['id'],
        `${quoted(earlier)} already has the id ${quoted(id)}. Rename one: every question has an id of its own.`,
      ),
    ];
  });
};

// EG-12: two questions with one answer may be one fact asked twice.

const sameAnswers: BankRule = (readings) => {
  const first = new Map<string, { id: string; written: string }>();
  return readings.map(({ file }) => {
    const answer = file === undefined ? undefined : comparableAnswer(file);
    if (file === undefined || answer === undefined) return [];
    const written = typeMap[file.question.type].answerOf(file.question) ?? answer;
    const earlier = first.get(answer);
    if (earlier === undefined) {
      first.set(answer, { id: file.id, written });
      return [];
    }
    return [
      issue(
        'bank.same_answer',
        'warning',
        ['EG-12'],
        ['question', 'key'],
        `Question ${quoted(earlier.id)} has the same answer: ${answersAsWritten(written, earlier.written)}. Confirm that this one asks about another fact.`,
      ),
    ];
  });
};

// Lint (a): one index of the bank's real answers, looked up by each typed key with tolerance on.

/** EG-34 caps maxTypos at 2, and the spec's typo thresholds forgive no more than 2 edits. */
const typoReach = 2;

const neighbourLint: BankRule = (readings) => {
  const typed = readings.map(({ file }) =>
    file?.question.type === 'type_answer' ? { file, built: buildForRules(file) } : undefined,
  );
  const lengths = typed.flatMap((question) =>
    question === undefined
      ? []
      : toleranceEntries(question.file, question.built).map(codePointLength),
  );
  if (lengths.length === 0) return readings.map(() => []);

  const files = readings.flatMap(({ file }) => (file === undefined ? [] : [file]));
  const index = neighbourIndex(neighbourCandidates(files), typoReach, lengths);
  return typed.map((question) =>
    question === undefined ? [] : nearNeighbours(question.file, question.built, index),
  );
};

const bankRules: readonly BankRule[] = [nameMismatches, duplicateIds, sameAnswers, neighbourLint];

/** The file's issues, each placed by its path; the YAML reader's own issues keep their place. */
function reportOf(source: BankFile, issues: readonly Issue[], yaml: YamlReading): BankFileReport {
  const placed = issues
    .map((found) => (found.line === undefined ? { ...found, ...yaml.locate(found.path) } : found))
    .sort(byPlace);
  return { path: source.path, kind: source.kind, level: levelOf(placed), issues: placed };
}

// Quizzes, collections and dailies: each read and shape-checked on its own, then the rules that
// look up the questions (and, for a collection, the quizzes) they name.

/** The id a file is known by: the one it writes, else its file name, so a broken file isn't "missing". */
const idOfFile = (source: BankFile, yaml: YamlReading, field: string): string => {
  const written = textAt(yaml.value, field);
  if (written !== undefined) return written;
  const name = source.path.slice(source.path.lastIndexOf('/') + 1);
  return name.endsWith('.yaml') ? name.slice(0, -'.yaml'.length) : name;
};

/** TX-10 for a set file: `<folder>/<id, slug or date>.yaml`. */
function setNameMismatch(
  source: BankFile,
  yaml: YamlReading,
  folder: string,
  field: string,
): Issue[] {
  const written = textAt(yaml.value, field);
  const expected = `${folder}/${written ?? ''}.yaml`;
  if (written === undefined || source.path === expected) return [];
  return [
    issue(
      'file.name_mismatch',
      'error',
      ['TX-10'],
      [field],
      `This file is at ${quoted(source.path)}, and its ${field} is ${quoted(written)}. Move it to ${quoted(expected)}.`,
    ),
  ];
}

interface SetReading<File> {
  readonly source: BankFile;
  readonly yaml: YamlReading;
  readonly validation: SetValidation<File>;
}

function readSet<File>(
  source: BankFile,
  validate: (value: unknown) => SetValidation<File>,
): SetReading<File> {
  const yaml = readFileYaml(source);
  const validation: SetValidation<File> =
    yaml.issues.length > 0 ? { issues: yaml.issues } : validate(yaml.value);
  return { source, yaml, validation };
}

const ofKind = (sorted: readonly BankFile[], kind: BankFileKind): BankFile[] =>
  sorted.filter((source) => source.kind === kind);

/** Adds every set file's report to `reports`, which holds the questions' already. */
function setReports(
  sorted: readonly BankFile[],
  questions: readonly Reading[],
  reports: Map<BankFile, BankFileReport>,
): void {
  const lookup = new Map<string, { file: QuestionFile | undefined; level: Level }>();
  for (const { source, yaml, file } of questions) {
    const id = idOfFile(source, yaml, 'id');
    const report = reports.get(source);
    if (!lookup.has(id)) lookup.set(id, { file, level: report?.level ?? 'invalid' });
  }
  const questionLookup: QuestionLookup = lookup;

  const quizzes = ofKind(sorted, 'quiz').map((source) => readSet(source, validateQuiz));
  const quizIds = new Set(quizzes.map(({ source, yaml }) => idOfFile(source, yaml, 'id')));
  const collections = ofKind(sorted, 'collection').map((source) =>
    readSet(source, validateCollection),
  );
  const dailies = ofKind(sorted, 'daily').map((source) => readSet(source, validateDaily));
  const entries: DailyEntry[] = dailies.flatMap(({ source, validation }) =>
    validation.file === undefined ? [] : [{ path: source.path, file: validation.file }],
  );
  const entryAt = new Map(entries.map((entry) => [entry.path, entry]));
  const index = dailyIndex(entries);

  const place = <File>(
    reading: SetReading<File>,
    folder: string,
    field: string,
    rules: (file: File) => Issue[],
  ) => {
    const { source, yaml, validation } = reading;
    const found = [
      ...validation.issues,
      ...setNameMismatch(source, yaml, folder, field),
      ...(validation.file === undefined ? [] : rules(validation.file)),
    ];
    reports.set(source, reportOf(source, found, yaml));
  };
  for (const reading of quizzes) {
    place<QuizFile>(reading, 'quizzes', 'id', (file) => quizRules(file, questionLookup));
  }
  for (const reading of collections) {
    place<CollectionFile>(reading, 'collections', 'slug', (file) => collectionRules(file, quizIds));
  }
  for (const reading of dailies) {
    const entry = entryAt.get(reading.source.path);
    place<DailyFile>(reading, 'dailies', 'date', () =>
      entry === undefined ? [] : dailyRules(entry, questionLookup, index),
    );
  }
}

/**
 * Validates a whole bank: each question file on its own (`readYaml`, then `validateQuestion` when
 * the YAML is clean), then the rules across files: `file.name_mismatch`, `id.duplicate`,
 * `bank.same_answer` and lint (a); then each quiz, collection and daily set, whose rules look up
 * the questions and quizzes they name. Every issue carries its line and column in its own file.
 */
export function validateBank(
  input: { readonly files: readonly BankFile[] },
  context: BankContext,
): BankReport {
  const sorted = [...input.files].sort((a, b) => byCodeUnits(a.path, b.path));
  const readings = sorted
    .filter(({ kind }) => kind === 'question')
    .map((source) => readQuestion(source, context));
  const found = bankRules.map((rule) => rule(readings));

  const reports = new Map<BankFile, BankFileReport>();
  readings.forEach((reading, at) => {
    const issues = [...reading.issues, ...found.flatMap((perReading) => perReading[at] ?? [])];
    reports.set(reading.source, reportOf(reading.source, issues, reading.yaml));
  });
  setReports(sorted, readings, reports);
  return { files: sorted.flatMap((source) => reports.get(source) ?? []) };
}

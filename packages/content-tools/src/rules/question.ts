import { validateBlocks } from '@repo/content-blocks';
import type { Block } from '@repo/content-blocks';
import { daysBetween, parseLocalDate } from '@repo/game-rules';
import type { LocalDate } from '@repo/game-rules';
import { mvpRegistry } from '@repo/quiz-engine';
import { approveForBuild, buildForRules, contentPlaces, expandShorthand } from '../build.ts';
import type { ContentPlace, ContentRole } from '../build.ts';
import { frozenCopy } from '../frozen.ts';
import type { Issue, IssueCode, Severity } from '../issues.ts';
import { startsWith, valueAt } from '../path.ts';
import type { Path } from '../path.ts';
import { contentPolicy } from '../policy.ts';
import type { LengthLimit } from '../policy.ts';
import { noSourceMessage, questionShapeSchema } from '../schemas.ts';
import type { Identity, QuestionFile, QuestionShape } from '../schemas.ts';
import { issuesFromZod, notTextIssue, plainMessages } from '../zod-issues.ts';
import { blockStrings, codePointLength, visibleText } from '../text.ts';
import type { BlockString } from '../text.ts';
import { typeMap } from '../types.ts';
import { duplicateOptions } from './duplicates.ts';
import { idContainsAnswer } from './ids.ts';
import { labelIssues, sourceRules } from './labels.ts';
import { typedRules } from './typed.ts';

export interface QuestionContext {
  /** The day of the check. `checkBy` is measured from it; nothing here reads a clock. */
  readonly today: LocalDate;
}

export interface QuestionValidation {
  /**
   * The file with shorthand expanded, present once its shape and its triple parse: a frozen copy,
   * which `buildEngineQuestion` builds when none of these issues is an error. Errors the bank adds
   * later don't change that.
   */
  file?: QuestionFile;
  /** Paths run from the file's root; the caller places them with `readYaml().locate`. */
  issues: Issue[];
}

const issue = (
  code: IssueCode,
  severity: Severity,
  rules: readonly string[],
  path: Path,
  message: string,
): Issue => ({ code, severity, path, message, rules: [...rules] });

/** One piece of content that passed `validateBlocks`. */
interface Content extends ContentPlace {
  readonly blocks: Block[];
}

/** Where a block of `content` stands: a single image is the place itself. */
const blockPath = (content: Content, index: number): Path =>
  content.role === 'media' ? content.path : [...content.path, index];

// The shape

const shapeIssues = (issues: Parameters<typeof issuesFromZod>[0], value: unknown): Issue[] =>
  issuesFromZod(issues, value).map((found) =>
    // No `sources` at all is no source: the same mistake, with the same code.
    found.code === 'schema.missing_field' && found.path.length === 1 && found.path[0] === 'sources'
      ? issue('source.missing', 'error', sourceRules, ['sources'], noSourceMessage)
      : found,
  );

const MARKUP = /\*\*|__|`|<[^\s<>][^<>]*>|\[[^\]]*\]\([^)]*\)/u;

/** Shorthand is plain text, so Markdown or HTML in it would show as typed. */
const markupWarnings = (file: QuestionShape): Issue[] =>
  contentPlaces(file).flatMap(({ path, role }) => {
    const value = valueAt(file, path);
    if (role === 'media' || typeof value !== 'string' || !MARKUP.test(value)) return [];
    return [
      issue(
        'text.looks_like_markup',
        'warning',
        ['ADR 0008'],
        path,
        'This is shown exactly as written, so the Markdown or HTML in it would show as typed. Remove it, or write blocks with marks.',
      ),
    ];
  });

// The record's dates

const recordRules = ['SAFE-07', 'checklist §4'];

/** A fact-check record is dated on or before the day of the check: no date in it is after `today`. */
function futureDates(file: QuestionShape, today: LocalDate): Issue[] {
  const record = file.factCheck;
  if (record === undefined) return [];
  const dated = [
    {
      path: ['factCheck', 'checkedOn'],
      date: record.checkedOn,
      field: "The record's checkedOn",
      fix: 'Write the day the check was done.',
    },
    ...record.sources.map((source, index) => ({
      path: ['factCheck', 'sources', index, 'openedOn'],
      date: source.openedOn,
      field: "This source's openedOn",
      fix: 'Write the day the checker opened it.',
    })),
  ];
  return dated
    .filter(({ date }) => daysBetween(today, parseLocalDate(date)) > 0)
    .map(({ path, date, field, fix }) =>
      issue(
        'factcheck.date_in_future',
        'error',
        recordRules,
        path,
        `${field}, ${date}, is after today, ${today}. ${fix}`,
      ),
    );
}

// Blocks

const blockRules = ['A11Y-10', 'ADR 0008'];

/** `validateBlocks` on one place, its issues placed from the file's root. */
function checkContent(file: unknown, place: ContentPlace): { content?: Content; issues: Issue[] } {
  const value = valueAt(file, place.path);
  // Absent: the schema or the engine reports it.
  if (value === undefined) return { issues: [] };
  if (place.role !== 'media' && (typeof value === 'number' || typeof value === 'boolean')) {
    return { issues: [notTextIssue(place.path, value)] };
  }

  const single = place.role === 'media';
  const result = validateBlocks(single ? [value] : value);
  if (result.ok) return { content: { ...place, blocks: result.blocks }, issues: [] };

  return {
    issues: result.issues.map((found) =>
      issue(
        `blocks.${found.code}`,
        'error',
        blockRules,
        // A single image was checked as `[image]`: its leading 0 is the place itself.
        [...place.path, ...(single ? found.path.slice(1) : found.path)],
        found.message,
      ),
    ),
  };
}

// The rules that read a valid file

const sameIdentity = (a: Identity, b: Identity): boolean =>
  ('person' in a && 'person' in b && a.person === b.person) ||
  ('ai' in a && 'ai' in b && a.ai.run === b.ai.run);

const checkerIsDrafter = (file: QuestionFile): Issue[] =>
  file.factCheck && sameIdentity(file.drafter, file.factCheck.checker)
    ? [
        issue(
          'factcheck.checker_is_drafter',
          'error',
          ['EG-02', 'FC-01'],
          ['factCheck', 'checker'],
          'The checker drafted this question. Have it checked by someone else: another person, or a separate AI run that never saw the draft.',
        ),
      ]
    : [];

function factCheckGate(file: QuestionFile): Issue[] {
  const record = file.factCheck;
  if (record === undefined) {
    return [
      issue(
        'factcheck.missing',
        'pending',
        ['SAFE-07'],
        ['factCheck'],
        'Fact-check this question and add the record under "factCheck" (fact-check-checklist.md §4).',
      ),
    ];
  }

  const issues: Issue[] = [];
  if (record.result !== 'pass') {
    issues.push(
      issue(
        'factcheck.not_pass',
        'pending',
        ['SAFE-07'],
        ['factCheck', 'result'],
        `The fact-check result is "${record.result}". Act on the notes, then have it checked again until it passes.`,
      ),
    );
    if (record.notes === undefined || !/\S/u.test(record.notes)) {
      issues.push(
        issue(
          'factcheck.notes_missing',
          'error',
          ['checklist §4'],
          ['factCheck', 'notes'],
          `Say what the checker found: a "${record.result}" result needs notes.`,
        ),
      );
    }
  }

  file.sources.forEach((source, index) => {
    const entries = record.sources.filter((entry) => entry.url === source.url);
    if (entries.length === 0) {
      issues.push(
        issue(
          'factcheck.source_unchecked',
          'pending',
          ['FC-02'],
          ['sources', index, 'url'],
          'The fact-check record has no source with exactly this url. The checker opens every source a player is shown: add it to the record.',
        ),
      );
    } else if (entries.some((entry) => !contentPolicy.playerSourceTiers.includes(entry.tier))) {
      issues.push(
        issue(
          'factcheck.source_tier',
          'pending',
          ['EG-45'],
          ['sources', index, 'url'],
          `The record gives this source a tier a player may not be shown. Link to a source of tier ${contentPolicy.playerSourceTiers.join(' or ')} instead.`,
        ),
      );
    }
  });

  const marked = new Set(record.checked.map((entry) => entry.part));
  for (const part of typeMap[file.question.type].checkedParts(file.question)) {
    if (marked.has(part)) continue;
    issues.push(
      issue(
        'factcheck.part_unchecked',
        'pending',
        ['FC-05', 'FC-10', 'FC-12'],
        ['factCheck', 'checked'],
        `Mark "${part}" as checked against one of the record's sources.`,
      ),
    );
  }
  return issues;
}

function checkBy(file: QuestionFile, today: LocalDate): Issue[] {
  if (file.checkBy === undefined) return [];
  const days = daysBetween(today, parseLocalDate(file.checkBy));
  const pending = (message: string) => [
    issue('time.check_by', 'pending', ['EG-53'], ['checkBy'], message),
  ];
  if (days <= 0) {
    return pending(
      `The check-by date ${file.checkBy} has come. Check the facts again, then set a new date.`,
    );
  }
  if (days > contentPolicy.checkByMaxDays) {
    return pending(
      `Set a check-by date at most ${String(contentPolicy.checkByMaxDays)} days ahead: ${file.checkBy} is ${String(days)} days away.`,
    );
  }
  return [];
}

/** Past "never over" is an error, past "aim for" a warning; the message gives both numbers. */
function overLength(path: Path, what: string, text: string, limit: LengthLimit): Issue[] {
  const count = codePointLength(text);
  const length = String(count);
  const max = String(limit.max);
  if (count > limit.max) {
    const aim = limit.aim === null ? '' : `, and aim for ${String(limit.aim)}`;
    return [
      issue(
        'length.over_limit',
        'error',
        ['EG-20'],
        path,
        `The ${what} runs to ${length} characters. Keep it to ${max} or fewer${aim}.`,
      ),
    ];
  }
  if (limit.aim !== null && count > limit.aim) {
    return [
      issue(
        'length.over_aim',
        'warning',
        ['EG-20'],
        path,
        `The ${what} runs to ${length} characters. Aim for ${String(limit.aim)} or fewer; ${max} is the most allowed.`,
      ),
    ];
  }
  return [];
}

/** The EG-20 limit a piece of content is held to, and what to call it. */
function limitOf(
  role: ContentRole,
  file: QuestionFile,
): { what: string; limit: LengthLimit } | undefined {
  const { lengths } = contentPolicy;
  switch (role) {
    case 'prompt':
      return file.question.type === 'true_false'
        ? { what: 'statement', limit: lengths.trueFalseStatement }
        : { what: 'prompt', limit: lengths.prompt };
    case 'explanation':
      return { what: 'explanation', limit: lengths.explanation };
    case 'payload': {
      const kind = typeMap[file.question.type].lengthKind;
      if (kind === 'option') return { what: 'option', limit: lengths.option };
      if (kind === 'item') return { what: 'item', limit: lengths.orderingItem };
      return undefined;
    }
    case 'media':
      return undefined;
  }
}

function lengthRules(file: QuestionFile, contents: readonly Content[]): Issue[] {
  const issues = contents.flatMap((content) => {
    const found = limitOf(content.role, file);
    const own = found
      ? overLength(content.path, found.what, visibleText(content.blocks), found.limit)
      : [];
    const alts = content.blocks.flatMap((block, index) =>
      block.type === 'image'
        ? overLength(
            [...blockPath(content, index), 'alt'],
            'alt text',
            block.alt,
            contentPolicy.lengths.altText,
          )
        : [],
    );
    return [...own, ...alts];
  });

  const { question } = file;
  const [shown] = question.type === 'type_answer' ? question.key.accepted : [];
  if (shown !== undefined) {
    issues.push(
      ...overLength(
        ['question', 'key', 'accepted', 0],
        'answer',
        shown,
        contentPolicy.lengths.typedAnswer,
      ),
    );
  }
  return issues;
}

const invisibleNames: Record<string, string> = {
  '\u200B': 'a zero-width space (U+200B)',
  '\u2060': 'a word joiner (U+2060)',
  '\uFEFF': 'a zero-width no-break space (U+FEFF)',
};

const INVISIBLE = /[\u200B\u2060\uFEFF]/u;

function invisibleCharacters(file: QuestionFile, contents: readonly Content[]): Issue[] {
  const strings: BlockString[] = contents.flatMap((content) =>
    content.blocks.flatMap((block, index) =>
      blockStrings(block).map(({ path, text }) => ({
        path: [...blockPath(content, index), ...path],
        text,
      })),
    ),
  );
  const { question } = file;
  if (question.type === 'type_answer') {
    for (const list of ['accepted', 'rejected'] as const) {
      (question.key[list] ?? []).forEach((text, index) => {
        strings.push({ path: ['question', 'key', list, index], text });
      });
    }
  }

  return strings.flatMap(({ path, text }) => {
    const found = INVISIBLE.exec(text)?.[0];
    if (found === undefined) return [];
    return [
      issue(
        'text.invisible_character',
        'warning',
        ['ADR 0008'],
        path,
        `This text holds ${invisibleNames[found] ?? 'an invisible character'}, which no one can see. Remove it.`,
      ),
    ];
  });
}

/** Addition B: v0 has nowhere to record an image's or a clip's licence and credit. */
function assetLicence(contents: readonly Content[]): Issue[] {
  for (const content of contents) {
    const index = content.blocks.findIndex(
      (block) => block.type === 'image' || block.type === 'audio',
    );
    if (index === -1) continue;
    return [
      issue(
        'asset.licence_unrecorded',
        'pending',
        ['EG-59', 'FC-13'],
        blockPath(content, index),
        'This question holds an image or audio clip. Its licence and credit have nowhere to be recorded until P4 decides where that record lives, so the question stays a draft until then.',
      ),
    ];
  }
  return [];
}

/**
 * Checks one question file in stages. A shape that fails is reported alone. Once the shape is
 * read, the block lists, the engine's triple, the labels and links, and the record's dates are all
 * checked, none hiding another. Once the triple parses too, the file comes back, as a frozen copy,
 * and the rules that read a whole file run: the fact-check gate, `checkBy`, lengths, text and
 * assets, reading only the content that `validateBlocks` passed, and a typed question's rules, on
 * the question as built. A file with no error here is approved for `buildEngineQuestion`; the
 * approval covers the file's own rules, and errors `validateBank` adds don't withdraw it.
 */
export function validateQuestion(value: unknown, context: QuestionContext): QuestionValidation {
  const shape = questionShapeSchema.safeParse(value, { error: plainMessages });
  if (!shape.success) return { issues: shapeIssues(shape.error.issues, value) };

  const authored = shape.data;
  const warnings = markupWarnings(authored);
  const expanded = expandShorthand(authored);

  const checked = contentPlaces(expanded).map((place) => ({
    place,
    ...checkContent(expanded, place),
  }));
  const blockIssues = checked.flatMap((result) => result.issues);
  const contents = checked.flatMap((result) => (result.content ? [result.content] : []));
  // The engine checks the same content again; what a block issue already covers isn't repeated.
  const covered = checked
    .filter((result) => result.issues.length > 0)
    .map((result) => result.place.path);

  const { type, payload, key } = expanded.question;
  const triple = { type, payload, key };
  const engine = mvpRegistry.questionSchema.safeParse(triple, { error: plainMessages });
  const engineIssues = engine.success
    ? []
    : issuesFromZod(engine.error.issues, triple, {
        prefix: ['question'],
        fallback: 'question.invalid',
      }).filter((found) => !covered.some((path) => startsWith(found.path, path)));

  const labels = labelIssues(authored);
  const dates = futureDates(authored, context.today);
  if (!engine.success) {
    return { issues: [...warnings, ...blockIssues, ...engineIssues, ...labels, ...dates] };
  }

  const file: QuestionFile = frozenCopy({ ...expanded, question: engine.data });
  const issues = [
    ...warnings,
    ...blockIssues,
    ...labels,
    ...dates,
    ...checkerIsDrafter(file),
    ...factCheckGate(file),
    ...checkBy(file, context.today),
    ...lengthRules(file, contents),
    ...invisibleCharacters(file, contents),
    ...assetLicence(contents),
    ...duplicateOptions(file),
    ...idContainsAnswer(file),
    ...(file.question.type === 'type_answer' ? typedRules(file, buildForRules(file)) : []),
  ];
  if (!issues.some((found) => found.severity === 'error')) approveForBuild(file);
  return { file, issues };
}

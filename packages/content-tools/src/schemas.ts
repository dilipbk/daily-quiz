import { localDateSchema, slugSchema } from '@repo/contracts';
import { parseLocalDate } from '@repo/game-rules';
import { maxResponseLength, mvpRegistry } from '@repo/quiz-engine';
import type { Question } from '@repo/quiz-engine';
import { stringify } from 'yaml';
import * as z from 'zod';
import type { Expanded } from './build.ts';
import { oneOf } from './issues.ts';
import type { Issue, IssueCode } from './issues.ts';
import { valueAt } from './path.ts';
import type { Path } from './path.ts';
import { contentPolicy } from './policy.ts';
import type { Difficulty } from './policy.ts';
import { labelIssues, sourceRules } from './rules/labels.ts';

// The shapes of a content file as authors write them (shared context, "The file format"). The
// primitives come from contracts and the question triple from the engine: nothing here restates
// them. A rule with a code of its own carries it in `params`, where `issuesFromZod` reads it.

interface CodedParams {
  readonly issueCode: IssueCode;
  readonly rules: readonly string[];
}

const isCoded = (params: unknown): params is CodedParams =>
  typeof valueAt(params, ['issueCode']) === 'string' && Array.isArray(valueAt(params, ['rules']));

// Messages: plain English with the fix, for every zod default this package's schemas can raise.

const kinds: Record<string, string> = {
  array: 'a list',
  boolean: 'true or false',
  int: 'a whole number',
  number: 'a number',
  object: 'a mapping of fields',
  string: 'text',
};

const kindOf = (value: unknown): string => {
  if (value === null || value === undefined) return 'nothing';
  return kinds[Array.isArray(value) ? 'array' : typeof value] ?? typeof value;
};

/** The messages zod would otherwise give in its own words. A schema's own message wins. */
export const plainMessages: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case 'invalid_type':
      return `Expected ${kinds[issue.expected] ?? issue.expected}, found ${kindOf(issue.input)}.`;
    case 'too_small': {
      const minimum = String(issue.minimum);
      if (issue.origin === 'string') {
        return minimum === '1'
          ? 'Write something here: it may not be empty.'
          : `Write at least ${minimum} characters.`;
      }
      if (issue.origin === 'array') return `List at least ${minimum === '1' ? 'one' : minimum}.`;
      return `Use ${minimum} or more.`;
    }
    case 'too_big': {
      const maximum = String(issue.maximum);
      if (issue.origin === 'string') return `Keep this to ${maximum} characters or fewer.`;
      if (issue.origin === 'array') return `List at most ${maximum}.`;
      return `Use ${maximum} or less.`;
    }
    case 'invalid_value':
      return `Use ${oneOf(issue.values.map(String))}.`;
    default:
      return undefined;
  }
};

// Fields. The labels (locale, domain, topic, tags, region tags) and the links are plain text
// here: `labelIssues` checks them after the shape, so a wrong label hides no other mistake.

const idSchema = z.string().refine((id) => slugSchema.safeParse(id).success, {
  error:
    'Write the id as lowercase words and digits joined by hyphens, up to 64 characters, such as "capital-canberra".',
});

const isReadableDate = (value: string): boolean => {
  if (!localDateSchema.safeParse(value).success) return false;
  try {
    parseLocalDate(value);
    return true;
  } catch {
    return false;
  }
};

/**
 * A date in contracts' form that game-rules can also read: years 0000 to 0099 pass the first and
 * not the second. Refused here, so no later step meets a date it can't read.
 */
const dateSchema = z.string().superRefine((value, context) => {
  if (isReadableDate(value)) return;
  context.addIssue({
    code: 'custom',
    message: `"${value}" is not a calendar date that can be read. Write it as YYYY-MM-DD, such as 2027-06-01.`,
  });
});

const difficulties = ['easy', 'medium', 'hard'] as const satisfies readonly Difficulty[];

// Identity: who drafted a question, or checked it (EG-02, FC-01).

/** A person, by their handle; or an AI, by its model and the run that did the work. */
export type Identity = { person: string } | { ai: { model: string; run: string } };

const handleSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,38}$/, {
  error:
    'Write the person as their handle: up to 39 lowercase letters, digits and hyphens, such as "example-drafter".',
});

const runPartSchema = z.string().regex(/^[A-Za-z0-9._:-]{1,64}$/, {
  error: 'Use up to 64 letters, digits, ".", "_", ":" and "-".',
});

// Both fields optional, then exactly one: each mistake is reported at its own field, which a
// union of two objects can't do.
const identitySchema = z
  .strictObject({
    person: handleSchema.optional(),
    ai: z.strictObject({ model: runPartSchema, run: runPartSchema }).optional(),
  })
  .refine((identity) => (identity.person === undefined) !== (identity.ai === undefined), {
    error: 'Name exactly one: { person: <handle> } or { ai: { model: <id>, run: <id> } }.',
  }) as z.ZodType as z.ZodType<Identity>;

// Sources: what a player is shown (SAFE-07, PLAY-06, EG-44), and the fact-check record behind it.

export const noSourceMessage =
  'List at least one source a player can open, with its title and https:// address.';

const sourceLinkSchema = z.strictObject({
  title: z.string().min(1).max(200),
  url: z.string(),
});

const sourcesSchema = z.array(sourceLinkSchema).refine((sources) => sources.length > 0, {
  error: noSourceMessage,
  params: { issueCode: 'source.missing', rules: sourceRules },
});

const recordSourceSchema = z.strictObject({
  url: z.string(),
  publisher: z.string().min(1).max(200),
  tier: z.enum(contentPolicy.recordTiers),
  openedOn: dateSchema,
  quote: z.string().min(1).max(500),
});

/** The fact-check record (fact-check-checklist.md §4). */
const factCheckSchema = z
  .strictObject({
    result: z.enum(['pass', 'fix', 'fail']),
    checker: identitySchema,
    checkedOn: dateSchema,
    sources: z.array(recordSourceSchema).min(1),
    /** What was checked: a part of the question and the record source (1-based) it was checked against. */
    checked: z.array(z.strictObject({ part: z.string().min(1), source: z.int().min(1) })).min(1),
    notes: z.string().max(1000).optional(),
  })
  .superRefine((record, context) => {
    record.checked.forEach((entry, index) => {
      if (entry.source > record.sources.length) {
        context.addIssue({
          code: 'custom',
          path: ['checked', index, 'source'],
          message: `Point to one of the record's sources, 1 to ${String(record.sources.length)}.`,
        });
      }
    });
  });

// Content

/** A block list, or text that the build turns into one paragraph (shorthand, format decision B). */
const contentSchema = z.union([z.string(), z.array(z.unknown())], {
  error: 'Write text, or a list of blocks.',
});

/** The engine caps a typed answer in UTF-16 units, and zod counts code points: a check of its own. */
const exampleSchema = z.string().refine((text) => text.length <= maxResponseLength, {
  error: `Keep an example to what a player can type: ${String(maxResponseLength)} characters at most, an emoji counting as two.`,
});

/** Fields only a typed question may have. On any other type they are unknown fields. */
const typedOnlyFields = ['toleranceNote', 'examples'] as const;

/**
 * The shape of a question file as authored: the first stage of `validateQuestion`. Block lists
 * may be shorthand, `question.payload` and `question.key` are left to the engine, and the labels
 * and links are plain text that `labelIssues` checks later.
 */
export const questionShapeSchema = z
  .strictObject({
    id: idSchema,
    locale: z.string(),
    domain: z.string(),
    topic: z.string(),
    tags: z.array(z.string()).optional(),
    regionTags: z.array(z.string()).optional(),
    difficulty: z.enum(difficulties),
    flags: z.array(z.enum(contentPolicy.flags)).optional(),
    checkBy: dateSchema.optional(),
    drafter: identitySchema,
    prompt: contentSchema,
    question: z.strictObject({
      type: z.enum(mvpRegistry.types),
      payload: z.unknown(),
      key: z.unknown(),
    }),
    toleranceNote: z.string().min(1).max(300).optional(),
    examples: z
      .strictObject({ accept: z.array(exampleSchema), reject: z.array(exampleSchema) })
      .optional(),
    explanation: contentSchema,
    sources: sourcesSchema,
    factCheck: factCheckSchema.optional(),
  })
  // Fields only a typed question may have. This runs even when another field failed, so one pass
  // reports them all, and so it reads the value as unknown.
  .superRefine(
    (value: unknown, context) => {
      const type = valueAt(value, ['question', 'type']);
      if (typeof type !== 'string' || type === 'type_answer' || !mvpRegistry.get(type)) return;
      for (const field of typedOnlyFields) {
        if (valueAt(value, [field]) === undefined) continue;
        context.addIssue({
          code: 'custom',
          path: [field],
          message: `"${field}" belongs to a type_answer question only. Remove it.`,
          params: { issueCode: 'schema.unknown_field', rules: [] },
        });
      }
    },
    { when: () => true },
  );

/** A question file as authored and shape-checked: what `expandShorthand` takes. */
export type QuestionShape = z.output<typeof questionShapeSchema>;

/**
 * The whole schema of a question file, for an editor or an importer (CMS-01, BE-04): the shape,
 * then the label and link rules, with the same codes and messages `validateQuestion` gives.
 * Blocks, the triple and the rules that read a whole file are `validateQuestion`'s.
 */
export const questionFileSchema = questionShapeSchema.superRefine((file, context) => {
  for (const found of labelIssues(file)) {
    context.addIssue({
      code: 'custom',
      path: found.path,
      message: found.message,
      params: { issueCode: found.code, rules: found.rules },
    });
  }
});

/**
 * A question file whose shape and triple parse, with shorthand expanded. Its prompt and
 * explanation are lists that `validateBlocks` has checked: sound blocks unless a `blocks.*` issue
 * lies under them, and then the file is invalid.
 */
export type QuestionFile = Omit<Expanded<QuestionShape>, 'question'> & { question: Question };

// Reading zod's issues

/**
 * A number or `true`/`false` where text belongs: YAML read an unquoted value as something else.
 * The message says what YAML read, and never offers that value as the text to write: `007` read
 * as 7, and writing "7" would keep the change.
 */
export const notTextIssue = (path: Path, value: number | boolean): Issue => ({
  code: 'schema.not_text',
  severity: 'error',
  path,
  message:
    typeof value === 'number'
      ? `Put this in quotes exactly as you meant it, for example "007" or "1.50". YAML read it as the number ${stringify(value).trim()}.`
      : `Put this in quotes exactly as you meant it. YAML read it as the value ${String(value)}, not as text.`,
  rules: [],
});

const expectsText = (issue: z.core.$ZodIssue): boolean => {
  if (issue.code === 'invalid_type') return issue.expected === 'string';
  if (issue.code !== 'invalid_union') return false;
  return issue.errors.some((branch) =>
    branch.some(
      (inner) =>
        inner.code === 'invalid_type' && inner.expected === 'string' && inner.path.length === 0,
    ),
  );
};

export interface ZodReading {
  /** Where the parsed value sits in the file. */
  readonly prefix?: Path;
  /** The code of an issue with none of its own: the file's schema, or the engine's. */
  readonly fallback?: 'schema.invalid_value' | 'question.invalid';
}

function explain(
  issue: z.core.$ZodIssue,
  root: unknown,
  { prefix = [], fallback = 'schema.invalid_value' }: ZodReading,
): Issue[] {
  const path: Path = issue.path.map((key) => (typeof key === 'symbol' ? String(key) : key));
  const at = (
    code: IssueCode,
    message: string,
    where: Path = path,
    rules: readonly string[] = [],
  ) => ({
    code,
    severity: 'error' as const,
    path: [...prefix, ...where],
    message,
    rules: [...rules],
  });

  switch (issue.code) {
    case 'unrecognized_keys':
      return issue.keys.map((key) =>
        at(
          'schema.unknown_field',
          `"${key}" is not a field here. Remove it, or check its spelling.`,
          [...path, key],
        ),
      );

    // A value of the wrong kind, or none: zod reports an absent enum as `invalid_value`.
    case 'invalid_type':
    case 'invalid_union':
    case 'invalid_value': {
      const value = valueAt(root, path);
      const field = path.at(-1);
      if (value === undefined && typeof field === 'string') {
        return [at('schema.missing_field', `Add "${field}": it is required.`)];
      }
      if ((typeof value === 'number' || typeof value === 'boolean') && expectsText(issue)) {
        return [notTextIssue([...prefix, ...path], value)];
      }
      return [at(fallback, issue.message)];
    }

    case 'custom':
      return [
        isCoded(issue.params)
          ? at(issue.params.issueCode, issue.message, path, issue.params.rules)
          : at(fallback, issue.message),
      ];

    default:
      return [at(fallback, issue.message)];
  }
}

/**
 * zod's issues as the pipeline's, each with a stable code: an unknown key is `unknown_field` per
 * key, an absent value `missing_field`, a number or boolean where text belongs `not_text`, a rule
 * with a code of its own that code, and anything else `fallback` with the message as written.
 */
export const issuesFromZod = (
  issues: readonly z.core.$ZodIssue[],
  root: unknown,
  reading: ZodReading = {},
): Issue[] => issues.flatMap((issue) => explain(issue, root, reading));

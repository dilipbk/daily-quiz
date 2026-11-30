import type { Block } from '@repo/content-blocks';
import { httpsUrlSchema, localDateSchema, localeSchema, slugSchema } from '@repo/contracts';
import { maxResponseLength, mvpRegistry } from '@repo/quiz-engine';
import type { Question } from '@repo/quiz-engine';
import { stringify } from 'yaml';
import * as z from 'zod';
import { regionCodes } from './data/region-codes.ts';
import { taxonomy } from './data/taxonomy.ts';
import type { Issue, IssueCode } from './issues.ts';
import { valueAt } from './path.ts';
import type { Path } from './path.ts';
import { contentPolicy } from './policy.ts';
import type { Difficulty } from './policy.ts';

// The shapes of a content file as authors write them (shared context, "The file format"). The
// primitives come from contracts and the question triple from the engine: nothing here restates
// them. A rule with a code of its own carries it in `params`, where `issuesFromZod` reads it.

export const sourceRules: readonly string[] = ['SAFE-07', 'PLAY-06', 'EG-44'];
const taxonomyRules = ['TX-01', 'TX-08'];

const quotedList = (values: readonly string[]): string =>
  values.map((value) => `"${value}"`).join(', ');

const oneOf = (values: readonly string[]): string =>
  values.length === 1 ? quotedList(values) : `one of ${quotedList(values)}`;

/** Refinement options for a rule with its own code and rule IDs. */
const coded = (issueCode: IssueCode, rules: readonly string[], message: string) => ({
  error: message,
  params: { issueCode, rules },
});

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
    case 'invalid_format':
      return issue.format === 'date'
        ? 'Write a calendar date as YYYY-MM-DD, such as 2027-06-01.'
        : undefined;
    default:
      return undefined;
  }
};

// Labels

/** Text that one of contracts' schemas accepts; any refusal reads as `message`. */
const conforming = (schema: z.ZodType<string>, message: string) =>
  z.string().refine((value) => schema.safeParse(value).success, { error: message });

const idSchema = conforming(
  slugSchema,
  'Write the id as lowercase words and digits joined by hyphens, up to 64 characters, such as "capital-canberra".',
);

const contentLocaleSchema = z
  .string()
  .refine(
    (locale) => localeSchema.safeParse(locale).success && contentPolicy.locales.includes(locale),
    coded(
      'locale.unsupported',
      ['L10N-11', 'TA-17'],
      `Use ${oneOf(contentPolicy.locales)}. No other content locale is supported yet.`,
    ),
  );

const domainIds = taxonomy.domains.map((domain) => domain.id);

const domainSchema = z
  .string()
  .refine(
    (id) => domainIds.includes(id),
    coded('taxonomy.unknown_domain', taxonomyRules, `Use ${oneOf(domainIds)} (taxonomy.md §2).`),
  );

const tagSchema = z
  .string()
  .refine(
    (tag) => taxonomy.tags.includes(tag),
    coded('taxonomy.unknown_tag', taxonomyRules, `Use ${oneOf(taxonomy.tags)} (taxonomy.md §4).`),
  );

const regionHint = (code: string): string => {
  if (code === 'UK') return ' The United Kingdom is "GB".';
  const upper = code.toUpperCase();
  return regionCodes.has(upper) ? ` Write it in upper case: "${upper}".` : '';
};

const regionSchema = z.string().superRefine((code, context) => {
  if (regionCodes.has(code)) return;
  context.addIssue({
    code: 'custom',
    message: `Use an assigned ISO 3166-1 alpha-2 code in upper case, such as "GB" or "NO".${regionHint(code)}`,
    params: { issueCode: 'region.invalid_code', rules: ['L10N-06', 'TX-09'] },
  });
});

/** A list in which each value appears once; a repeat is reported where it repeats. */
const listedOnce = (item: z.ZodType<string>, noun: string) =>
  z.array(item).superRefine((values, context) => {
    values.forEach((value, index) => {
      if (values.indexOf(value) < index) {
        context.addIssue({
          code: 'custom',
          path: [index],
          message: `List each ${noun} once: "${value}" is already listed.`,
        });
      }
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

const urlSchema = z
  .string()
  .refine(
    (url) => httpsUrlSchema.safeParse(url).success,
    coded(
      'source.not_https',
      sourceRules,
      'Link to the page by its https:// address: lowercase "https://", a named host, no port and no spaces.',
    ),
  );

const maxSources = 10;

export const noSourceMessage =
  'List at least one source a player can open, with its title and https:// address.';

const sourceLinkSchema = z.strictObject({
  title: z.string().min(1).max(200),
  url: urlSchema,
});

const sourcesSchema = z
  .array(sourceLinkSchema)
  .refine((sources) => sources.length > 0, coded('source.missing', sourceRules, noSourceMessage))
  .refine(
    (sources) => sources.length <= maxSources,
    coded(
      'source.too_many',
      sourceRules,
      `List at most ${String(maxSources)} sources: the ones a player most needs.`,
    ),
  );

const recordSourceSchema = z.strictObject({
  url: urlSchema,
  publisher: z.string().min(1).max(200),
  tier: z.enum(contentPolicy.recordTiers),
  openedOn: localDateSchema,
  quote: z.string().min(1).max(500),
});

/** The fact-check record (fact-check-checklist.md §4). */
const factCheckSchema = z
  .strictObject({
    result: z.enum(['pass', 'fix', 'fail']),
    checker: identitySchema,
    checkedOn: localDateSchema,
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
 * A question file as authored: block lists may be shorthand, and `question.payload` and
 * `question.key` are left to the engine. `validateQuestion` checks everything else in turn.
 */
export const questionFileSchema = z
  .strictObject({
    id: idSchema,
    locale: contentLocaleSchema,
    domain: domainSchema,
    topic: z.string(),
    tags: listedOnce(tagSchema, 'tag').optional(),
    regionTags: listedOnce(regionSchema, 'region tag').optional(),
    difficulty: z.enum(difficulties),
    flags: z.array(z.enum(contentPolicy.flags)).optional(),
    checkBy: localDateSchema.optional(),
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
  // Rules across fields. They run even when another field failed, so one pass reports them all,
  // and so they read the value as unknown.
  .superRefine(
    (value: unknown, context) => {
      const domain = taxonomy.domains.find((known) => known.id === valueAt(value, ['domain']));
      const topic = valueAt(value, ['topic']);
      if (domain && typeof topic === 'string' && !domain.topics.some((t) => t.id === topic)) {
        context.addIssue({
          code: 'custom',
          path: ['topic'],
          message: `Use a topic of ${domain.id}: ${oneOf(domain.topics.map((t) => t.id))} (taxonomy.md §3).`,
          params: { issueCode: 'taxonomy.unknown_topic', rules: taxonomyRules },
        });
      }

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
export type AuthoredQuestionFile = z.output<typeof questionFileSchema>;

/** A question file once valid: shorthand expanded, every block list checked, the triple parsed. */
export type QuestionFile = Omit<AuthoredQuestionFile, 'prompt' | 'explanation' | 'question'> & {
  prompt: Block[];
  explanation: Block[];
  question: Question;
};

// Reading zod's issues

/** A number or `true`/`false` where text belongs: YAML read an unquoted value as something else. */
export const notTextIssue = (path: Path, value: number | boolean): Issue => ({
  code: 'schema.not_text',
  severity: 'error',
  path,
  message: `Write this as text in quotes: "${stringify(value).trim()}". Unquoted, YAML reads it as ${
    typeof value === 'number'
      ? 'a number, which can change it (1.50 reads as 1.5)'
      : 'true or false'
  }.`,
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

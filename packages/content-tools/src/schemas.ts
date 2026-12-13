import { localDateSchema, slugSchema } from '@repo/contracts';
import { parseLocalDate } from '@repo/game-rules';
import { maxResponseLength, mvpRegistry } from '@repo/quiz-engine';
import type { Question } from '@repo/quiz-engine';
import * as z from 'zod';
import type { Expanded } from './build.ts';
import type { DeepReadonly } from './frozen.ts';
import { valueAt } from './path.ts';
import { contentPolicy } from './policy.ts';
import type { Difficulty } from './policy.ts';
import { labelIssues, sourceRules } from './rules/labels.ts';

// The shapes of a content file as authors write them (shared context, "The file format"). The
// primitives come from contracts and the question triple from the engine: nothing here restates
// them. A rule with a code of its own carries it in `params`, where `issuesFromZod` reads it.

// Fields. The labels (locale, domain, topic, tags, region tags) and the links are plain text
// here: `labelIssues` checks them after the shape, so a wrong label hides no other mistake.

export const idSchema = z.string().refine((id) => slugSchema.safeParse(id).success, {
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
export const dateSchema = z.string().superRefine((value, context) => {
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

export const handleSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,38}$/, {
  error:
    'Write the person as their handle: up to 39 lowercase letters, digits and hyphens, such as "example-drafter".',
});

const runPartSchema = z.string().regex(/^[A-Za-z0-9._:-]{1,64}$/, {
  error: 'Use up to 64 letters, digits, ".", "_", ":" and "-".',
});

// Both fields optional, then exactly one: each mistake is reported at its own field, which a
// union of two objects can't do.
export const identitySchema = z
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
    // With no sources, `min(1)` has said so once: no entry is told to point at "1 to 0".
    if (record.sources.length === 0) return;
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
 * A question file whose shape and triple parse, with shorthand expanded, as `validateQuestion`
 * returns it: frozen all the way down, and typed so. Its prompt and explanation are lists that
 * `validateBlocks` has checked: sound blocks unless a `blocks.*` issue lies under them, and then
 * the file is invalid. Its question is as written (`AsWrittenQuestion`).
 */
export type QuestionFile = DeepReadonly<
  Omit<Expanded<QuestionShape>, 'question'> & { question: Question }
>;

/**
 * The question a file holds, as written: a typed key's `maxTypos` is there only if the author set
 * it. It is not the engine's `Question` and can't be passed as one, for any type (review item 1):
 * `buildEngineQuestion` builds that, with `maxTypos` written.
 */
export type AsWrittenQuestion = QuestionFile['question'];

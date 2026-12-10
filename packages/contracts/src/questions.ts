import { blocksSchema } from '@repo/content-blocks';
import {
  createRegistry,
  mvpQuestionTypes,
  mvpRegistry,
  scoringConfigSchema,
  toPlayerQuestion,
} from '@repo/quiz-engine';
import type { AnyQuestionTypeModule, Question } from '@repo/quiz-engine';
import * as z from 'zod';
import { httpsUrlSchema, idSchema, localeSchema, slugSchema } from './primitives.ts';
import { renderingsSchema } from './published.ts';

// A question on the wire. The engine owns the triple `{ type, payload, key }` and its schemas
// (ADR 0020); this file adds the rest of what a session needs: the prompt, the explanation, and
// the three values the engine is handed as arguments. Those three are frozen when a session's
// snapshot is built, so the device and the server score with the same numbers (ADR 0021).

const sourceLinkSchema = z.object({
  title: z.string().min(1).max(200),
  url: httpsUrlSchema,
});

/**
 * The engine's question modules, with one change: a `type_answer` key must hold `maxTypos`.
 *
 * The engine reads a missing `maxTypos` as its own tolerant default (ADR 0021, R6). Authored
 * content never relies on it: the build writes 0 unless the author opts in (QT-03, EG-33,
 * ADR 0082). So a typed key on the wire without it skipped the build, and is refused rather than
 * graded with the default. This is the one place outside a type's module that names a type
 * (ADR 0096); it throws if the engine's module no longer has the field, so the rule can't lapse.
 *
 * @internal Exported from this file for its test; `index.ts` doesn't export it.
 */
export function requireTypedTolerance(
  modules: readonly AnyQuestionTypeModule[],
): readonly AnyQuestionTypeModule[] {
  if (!modules.some(({ type }) => type === 'type_answer')) {
    throw new Error(
      'The engine has no type_answer module, so its maxTypos rule has no key to hold.',
    );
  }

  return modules.map((module) => {
    if (module.type !== 'type_answer') return module;

    const { keySchema } = module;
    if (!(keySchema instanceof z.ZodObject)) {
      throw new Error(
        'The type_answer key schema is not an object, so maxTypos cannot be required.',
      );
    }
    if (!Object.hasOwn(keySchema.shape, 'maxTypos')) {
      throw new Error('The type_answer key schema has no maxTypos field to hold.');
    }
    return { ...module, keySchema: keySchema.required({ maxTypos: true }) };
  });
}

/** The engine's question, with a typed answer's `maxTypos` always present. */
export type PublishedQuestion =
  | Exclude<Question, { type: 'type_answer' }>
  | (Extract<Question, { type: 'type_answer' }> & {
      key: Extract<Question, { type: 'type_answer' }>['key'] & { maxTypos: number };
    });

/**
 * A question with its key, wherever it travels: in a session's snapshot, in the Global Daily
 * set, in the store BE-04 publishes to. The engine's union in every other respect, built from the
 * same modules (ADR 0020), so a sixth type arrives here unchanged. A required field rather than a
 * refinement, so the OpenAPI document says it too (ADR 0023).
 *
 * The cast mirrors the engine's own (`packages/quiz-engine/src/core/registry.ts:154`): the union is
 * built from a list, so zod can't infer its type. `tests/questions.test.ts` holds the type to the
 * schema at run time, and holds that the engine's `Question` is not a `PublishedQuestion`.
 */
export const publishedQuestionSchema = createRegistry(requireTypedTolerance(mvpQuestionTypes))
  .questionSchema as z.ZodType as z.ZodType<PublishedQuestion>;

/** What a question carries whether or not its key travels with it. */
const itemShape = {
  id: idSchema,
  /** The version that was played. Editing a published question makes a new one (spec §11.2). */
  version: z.int().min(1).max(1_000_000),
  /** The launch domain the question belongs to: what tints the screen and the result grid. */
  domain: slugSchema,
  /** The question's content language, which grading reads. Never the device's. */
  locale: localeSchema,
  /**
   * From the question's rating when the snapshot was built. The bounds are the engine's: its
   * score input refuses a multiplier that isn't above 0 and at most 10.
   */
  difficultyMultiplier: z.number().positive().max(10),
  /** The Standard limit the speed bonus is measured against, whatever the player's setting (D13). */
  standardLimitMs: z.int().min(1).max(600_000),
  prompt: blocksSchema,
  /** The renderings of the prompt and of the payload: everything shown before an answer. */
  renderings: renderingsSchema,
};

/**
 * A question in a Tier B session's snapshot: the key travels with it and the device grades
 * (spec §10.1). The explanation keeps its own renderings, so that a view without the key can
 * leave behind everything that is shown only after an answer.
 */
export const sessionQuestionSchema = z.object({
  ...itemShape,
  question: publishedQuestionSchema,
  explanation: z.object({
    blocks: blocksSchema,
    /** PLAY-06: every question cites what it rests on. */
    sources: z.array(sourceLinkSchema).min(1).max(10),
    renderings: renderingsSchema,
  }),
});

/**
 * A question as a player may see it before answering, wherever the key must stay behind: a
 * preview, a shared page, a Tier A session. Strict, so a key, an explanation or its sources
 * can't ride along, here or inside `question`.
 */
export const playerQuestionItemSchema = z.strictObject({
  ...itemShape,
  question: mvpRegistry.playerQuestionSchema,
});

export type SessionQuestion = z.infer<typeof sessionQuestionSchema>;
export type PlayerQuestionItem = z.infer<typeof playerQuestionItemSchema>;

/**
 * The keyless view of a session question. It is built from the fields named here and not by
 * removing the key, so whatever else a stored question gains stays behind by default.
 */
export function toPlayerQuestionItem(item: SessionQuestion): PlayerQuestionItem {
  return {
    id: item.id,
    version: item.version,
    domain: item.domain,
    locale: item.locale,
    difficultyMultiplier: item.difficultyMultiplier,
    standardLimitMs: item.standardLimitMs,
    prompt: item.prompt,
    renderings: item.renderings,
    question: toPlayerQuestion(item.question),
  };
}

/** The most questions one session holds. A hard cap: it bounds a snapshot and a completion. */
export const maxSessionQuestions = 50;

/**
 * What a session is scored with, as the values themselves: the scoring config and the type
 * tunables in force when its snapshot was built. A session keeps them however remote config
 * changes afterwards (roadmap §7), and the server re-grades from the snapshot alone.
 */
export const sessionRulesSchema = z.object({
  scoring: scoringConfigSchema,
  tunables: mvpRegistry.tunablesSchema,
});

/** An immutable snapshot: everything grading and scoring read, and nothing that changes. */
export const questionSetSchema = z.object({
  rules: sessionRulesSchema,
  questions: z
    .array(sessionQuestionSchema)
    .min(1)
    .max(maxSessionQuestions)
    .refine((questions) => new Set(questions.map(({ id }) => id)).size === questions.length, {
      error: 'A question appears once in a set.',
    }),
});

export type SessionRules = z.infer<typeof sessionRulesSchema>;
export type QuestionSet = z.infer<typeof questionSetSchema>;

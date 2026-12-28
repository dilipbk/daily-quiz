import { gradeSchema, mvpRegistry } from '@repo/quiz-engine';
import type { AnswerScore, SessionEvaluation, SessionItem } from '@repo/quiz-engine';
import * as z from 'zod';
import { defineEndpoint } from '../endpoint.ts';
import {
  countSchema,
  idSchema,
  isoTimestampSchema,
  localDateSchema,
  timeZoneSchema,
  utcOffsetMinutesSchema,
} from '../primitives.ts';
import { maxSessionQuestions, questionSetSchema } from '../questions.ts';
import type { QuestionSet } from '../questions.ts';
import { playModeSchema } from '../rules.ts';
import { progressSchema } from './progress.ts';

// Sessions and their completion (spec §19.3, §10, roadmap §4.3). A session is a player's attempt
// at a set of questions. Its snapshot never changes, the device grades against it as the player
// goes, and one request at the end carries every answer. The server grades the same answers
// against the same snapshot with the same engine, and its result is the authority.

// Starting a session

/**
 * What to play. It is get-or-create, so two devices get one session, and it needs no
 * `Idempotency-Key`.
 *
 * A daily is unique on player, date and source. Every date that is today or tomorrow somewhere on
 * Earth is accepted, which is how a daily is prefetched (DLY-07); any other date answers
 * `daily_not_available`, as a date with no daily does (ADR 0119).
 *
 * A quiz is first played in `standard` or `relaxed`, and either one returns the open session of the
 * other, in the mode it began in (ADR 0124). Once the quiz is completed, both return that completed
 * session, and `practice` returns the open replay or starts one. Before that, `practice` answers
 * `quiz_not_completed`, which a completion still in the outbox can cause.
 *
 * A challenge's session comes from accepting the challenge (BE-15).
 */
export const createSessionSchema = z.discriminatedUnion('source', [
  z.strictObject({ source: z.literal('global_daily'), date: localDateSchema }),
  z.strictObject({ source: z.literal('daily_5'), date: localDateSchema }),
  z.strictObject({ source: z.literal('quiz'), quizId: idSchema, mode: playModeSchema }),
]);

// The server's result

const answerScoreSchema: z.ZodType<AnswerScore> = z.object({
  base: countSchema,
  speedBonus: countSchema,
  combo: countSchema,
  total: countSchema,
  streak: countSchema,
});

/**
 * The engine's `SessionEvaluation`, as `evaluateSession` returns it: a grade and a score for each
 * answer, in the order of the session's questions, whatever order they were sent in (ADR 0121).
 * The app can compare it with its own, field by field.
 */
export const sessionEvaluationSchema: z.ZodType<SessionEvaluation> = z.object({
  grades: z.array(gradeSchema).max(maxSessionQuestions),
  score: z.object({
    answers: z.array(answerScoreSchema).max(maxSessionQuestions),
    totalPoints: countSchema,
    correctCount: countSchema,
    questionCount: countSchema,
  }),
});

export const completionResultSchema = z.object({
  sessionId: idSchema,
  /**
   * When the server handled the completion. A retry under the same `Idempotency-Key` gets the
   * stored result back, this time included, so the app doesn't measure its clock from it.
   */
  serverTime: isoTimestampSchema,
  /** The calendar date the completion was credited to: the player's local date when it ended. */
  creditedDate: localDateSchema,
  evaluation: sessionEvaluationSchema,
  xpEarned: countSchema,
  /** DLY-06: the share of the date's other players this score beats, or `null` where none is shown. */
  percentile: z.int().min(0).max(100).nullable(),
  /** The player's progress with this completion counted, so the app needs no second request. */
  progress: progressSchema,
});

// A session

const sessionShape = {
  id: idSchema,
  mode: playModeSchema,
  status: z.enum(['open', 'completed']),
  createdAt: isoTimestampSchema,
  /**
   * After this the session can no longer be started or resumed. For a daily it is the moment its
   * date has ended everywhere, 12:00Z on the next day (ADR 0119); the app also stops at the end
   * of the date where the player is. For a quiz it is 30 days after the session was made (ADR 0124).
   */
  expiresAt: isoTimestampSchema,
  serverTime: isoTimestampSchema,
  /** The stored result once the session is completed, so a second device shows the same one. */
  result: completionResultSchema.nullable(),
};

/**
 * A player's session. A Global Daily names the content version of its body, which the app
 * fetches from `GET /daily/global/:date/:contentVersion`; every other source carries its set.
 * A session keeps the content version it was made with when the daily is corrected (ADR 0119).
 */
export const sessionSchema = z
  .discriminatedUnion('source', [
    z.object({
      ...sessionShape,
      source: z.literal('global_daily'),
      date: localDateSchema,
      contentVersion: idSchema,
    }),
    z.object({
      ...sessionShape,
      source: z.literal('daily_5'),
      date: localDateSchema,
      set: questionSetSchema,
    }),
    z.object({
      ...sessionShape,
      source: z.literal('quiz'),
      quizId: idSchema,
      quizVersion: z.int().min(1).max(1_000_000),
      set: questionSetSchema,
    }),
  ])
  .refine((session) => (session.status === 'completed') === (session.result !== null), {
    error: 'A completed session has its result, and an open one has none.',
    path: ['result'],
  });

// Completing a session

/** The furthest a device's clock can be from the server's and still be believed: a century. */
const maxClockOffsetMs = 3_200_000_000_000;

/**
 * The most a completion may report one question open, or paused, in milliseconds: seven days. It
 * is a sanity bound, not a session's life (that is `expiresAt`, BE-05). With the Untimed setting
 * (A11Y-08) or in Relaxed nothing times out, so the app sends the bound itself once its measure
 * passes it, and a late answer is never refused whole (ADR 0084).
 */
const maxQuestionMs = 7 * 86_400_000;

const answerEntrySchema = z.strictObject({
  questionId: idSchema,
  /** What the player submitted, tagged with its type, or `null` when the question timed out. */
  answer: mvpRegistry.answerSchema.nullable(),
  /**
   * Whole milliseconds the question was open, pauses left out: what the speed bonus is measured
   * on. With the Untimed setting it can pass the Standard limit by any amount, up to the bound.
   */
  elapsedMs: z.int().min(0).max(maxQuestionMs),
  /**
   * Whether the answer is scored against the question's Standard limit (D13, ADR 0084). `true` in
   * a timed play mode, Standard or Practice (ADR 0124), whatever the player's timer setting
   * (A11Y-08), Untimed included: a correct answer gets the speed bonus for the time left on that
   * limit, and none after it. `false` in a play mode with no timer, which is Relaxed (PLAY-02)
   * today: no limit, and so no speed bonus.
   */
  timed: z.boolean(),
  /** Whole milliseconds the question spent paused, for the plausibility check (spec §10.3). */
  pausedMs: z.int().min(0).max(maxQuestionMs),
});

/**
 * Everything the server needs to grade a session again and credit it to a day. Strict, and sent
 * with an `Idempotency-Key`: the app writes it to its outbox before the first send and repeats
 * the same body under the same key until it is answered (OFF-03).
 */
export const completionSchema = z.strictObject({
  /** The version of the grading engine in the app that played. */
  engineVersion: z.int().min(1).max(1_000_000),
  /**
   * By the device's clock. A clock can be set back while a session runs, so nothing here requires
   * this to be before `completedAt`: that is for the server's plausibility check to weigh.
   */
  startedAt: isoTimestampSchema,
  /** By the device's clock: the instant the streak day is credited from (OFF-04). */
  completedAt: isoTimestampSchema,
  /**
   * The server's clock minus the device's, in milliseconds, as the app last measured it from a
   * `serverTime`; `null` if it never has. The server adds it to the two times above.
   */
  serverOffsetMs: z.int().min(-maxClockOffsetMs).max(maxClockOffsetMs).nullable(),
  /** The device's zone when the session ended. It decides the calendar date that is credited. */
  timeZone: timeZoneSchema,
  /** The zone's offset at that instant: the server's fallback for a zone it doesn't know (ADR 0005). */
  utcOffsetMinutes: utcOffsetMinutesSchema,
  /** One entry for each question of the session, in the order they were answered. */
  answers: z
    .array(answerEntrySchema)
    .min(1)
    .max(maxSessionQuestions)
    .refine(
      (answers) => new Set(answers.map((entry) => entry.questionId)).size === answers.length,
      { error: 'A question is answered once.' },
    ),
});

export const sessionParamsSchema = z.strictObject({ sessionId: idSchema });

export type CreateSession = z.infer<typeof createSessionSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Completion = z.infer<typeof completionSchema>;
export type CompletionResult = z.infer<typeof completionResultSchema>;

export type SessionItemsResult =
  | { readonly ok: true; readonly items: SessionItem[] }
  | {
      readonly ok: false;
      /** The completion answers a question the set doesn't hold, leaves one out, or repeats one. */
      readonly reason: 'unknown_question' | 'missing_question' | 'repeated_question';
      readonly questionId: string;
    };

/**
 * A snapshot and a completion as the engine's input: what the app passes to `evaluateSession`
 * when a session finishes and what the server passes when it grades it again. It lives here so
 * there is one way to build it: items in the order answered, each with the snapshot's question,
 * locale and multiplier, and the snapshot's Standard limit when the answer is scored against it
 * (`timed`: every play with a timer, whatever the timer setting).
 */
export function sessionItemsOf(
  set: Pick<QuestionSet, 'questions'>,
  completion: Pick<Completion, 'answers'>,
): SessionItemsResult {
  const questions = new Map(set.questions.map((question) => [question.id, question]));
  const answered = new Set<string>();
  const items: SessionItem[] = [];

  for (const entry of completion.answers) {
    const question = questions.get(entry.questionId);
    if (question === undefined) {
      return { ok: false, reason: 'unknown_question', questionId: entry.questionId };
    }
    if (answered.has(entry.questionId)) {
      return { ok: false, reason: 'repeated_question', questionId: entry.questionId };
    }
    answered.add(entry.questionId);

    items.push({
      question: question.question,
      answer: entry.answer,
      locale: question.locale,
      difficultyMultiplier: question.difficultyMultiplier,
      timing: entry.timed
        ? { timed: true, elapsedMs: entry.elapsedMs, standardLimitMs: question.standardLimitMs }
        : { timed: false },
    });
  }

  const missing = set.questions.find((question) => !answered.has(question.id));
  if (missing !== undefined)
    return { ok: false, reason: 'missing_question', questionId: missing.id };

  return { ok: true, items };
}

export const createSession = defineEndpoint({
  id: 'sessions.create',
  area: 'sessions',
  method: 'POST',
  path: '/sessions',
  access: 'player',
  summary: "Start a session, or get the player's existing session of the daily or quiz.",
  params: null,
  query: null,
  body: createSessionSchema,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: sessionSchema },
  errors: ['daily_not_available', 'not_found', 'quiz_not_completed'],
});

/**
 * A completion is never refused for arriving late, and a parallel duplicate waits and is answered
 * with the stored result (ADR 0121). `session_expired` is kept for a challenge. A daily completed
 * before its date begins where the player is answers `invalid_request`.
 */
export const completeSession = defineEndpoint({
  id: 'sessions.complete',
  area: 'sessions',
  method: 'POST',
  path: '/sessions/:sessionId/complete',
  access: 'player',
  summary: 'Complete a session: grade it, credit its XP and streak day, and return the result.',
  params: sessionParamsSchema,
  query: null,
  body: completionSchema,
  idempotencyKey: true,
  caching: 'none',
  success: { status: 200, body: completionResultSchema },
  errors: [
    'idempotency_key_required',
    'not_found',
    'session_expired',
    'payload_too_large',
    'idempotency_key_reused',
  ],
});

import { evaluateSession, mvpRegistry } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import {
  completeSession,
  completionResultSchema,
  completionSchema,
  createSession,
  createSessionSchema,
  sessionItemsOf,
  sessionSchema,
} from '../src/areas/sessions.ts';
import type { Completion } from '../src/areas/sessions.ts';
import { errorCatalog } from '../src/errors.ts';
import { globalDailySetFixture } from '../src/fixtures/dailies.ts';
import {
  completedGlobalDailySessionFixture,
  completionFixture,
  completionResultFixture,
  completedDaily5SessionFixture,
  createDaily5Fixture,
  daily5CompletionFixture,
  createGlobalDailyFixture,
  createQuizFixture,
  daily5SessionFixture,
  globalDailySessionFixture,
  quizSessionFixture,
  untimedSettingCompletionFixture,
  untimedSettingEvaluationFixture,
} from '../src/fixtures/sessions.ts';
import { accepts, withValue, without } from './support.ts';

// Sessions and their completion (roadmap §4.3, spec §10): the snapshot and the completion carry
// everything the engine needs, so the device and the server reach the same result.

const firstAnswer = completionFixture.answers[0];
if (firstAnswer === undefined) throw new Error('The completion fixture has no answers.');

/** The completion fixture with its first answer changed. */
const withFirstAnswer = (change: object): unknown => ({
  ...completionFixture,
  answers: [{ ...firstAnswer, ...change }, ...completionFixture.answers.slice(1)],
});

describe('POST /sessions', () => {
  it('needs a player session, and takes what to play', () => {
    expect(createSession).toMatchObject({ method: 'POST', path: '/sessions', access: 'player' });

    for (const request of [createGlobalDailyFixture, createDaily5Fixture, createQuizFixture]) {
      expect(createSessionSchema.parse(request)).toEqual(request);
    }
  });

  it('a daily is asked for by date, and a quiz by id and mode', () => {
    expect(accepts(createSessionSchema, { source: 'global_daily' })).toBe(false);
    expect(accepts(createSessionSchema, { source: 'global_daily', date: '2026-02-30' })).toBe(
      false,
    );
    expect(accepts(createSessionSchema, { source: 'quiz', quizId: 'quiz-1' })).toBe(false);
    expect(accepts(createSessionSchema, { source: 'quiz', quizId: 'quiz-1', mode: 'turbo' })).toBe(
      false,
    );
    expect(accepts(createSessionSchema, { ...createGlobalDailyFixture, playerId: 'p2' })).toBe(
      false,
    );
  });

  it('ADR 0124: Practice of a quiz not completed yet has a refusal of its own', () => {
    expect(createSession.errors).toContain('quiz_not_completed');
    expect(errorCatalog.quiz_not_completed.status).toBe(409);
  });

  it('a daily session holds a content version and no questions', () => {
    expect(sessionSchema.parse(globalDailySessionFixture)).toEqual(globalDailySessionFixture);
    expect(globalDailySessionFixture).not.toHaveProperty('set');
    expect(accepts(sessionSchema, without(globalDailySessionFixture, 'contentVersion'))).toBe(
      false,
    );
  });

  it('a Daily 5 session and a quiz session hold their sets', () => {
    expect(sessionSchema.parse(daily5SessionFixture)).toEqual(daily5SessionFixture);
    expect(sessionSchema.parse(quizSessionFixture)).toEqual(quizSessionFixture);
    expect(accepts(sessionSchema, without(daily5SessionFixture, 'set'))).toBe(false);
    expect(accepts(sessionSchema, without(quizSessionFixture, 'set'))).toBe(false);
  });

  it('every session carries server time and when it expires', () => {
    for (const field of ['serverTime', 'expiresAt', 'createdAt']) {
      expect(accepts(sessionSchema, without(globalDailySessionFixture, field)), field).toBe(false);
    }
  });

  it('a completed session has its result, and an open one has none', () => {
    expect(sessionSchema.parse(completedGlobalDailySessionFixture)).toEqual(
      completedGlobalDailySessionFixture,
    );
    expect(
      accepts(sessionSchema, withValue(globalDailySessionFixture, 'status', 'completed')),
    ).toBe(false);
    expect(
      accepts(sessionSchema, withValue(completedGlobalDailySessionFixture, 'status', 'open')),
    ).toBe(false);
  });
});

describe('POST /sessions/:sessionId/complete', () => {
  it('requires an Idempotency-Key and names what it can refuse', () => {
    expect(completeSession).toMatchObject({
      method: 'POST',
      path: '/sessions/:sessionId/complete',
      access: 'player',
      idempotencyKey: true,
    });
    expect(completeSession.errors).toEqual(
      expect.arrayContaining([
        'idempotency_key_required',
        'idempotency_key_reused',
        'payload_too_large',
        'session_expired',
      ]),
    );
  });

  it('sessions.complete does not list request_in_progress (ADR 0121)', () => {
    expect(completeSession.errors).not.toContain('request_in_progress');
  });

  it('the completion fixture parses', () => {
    expect(completionSchema.parse(completionFixture)).toEqual(completionFixture);
  });

  it('a completion carries the zone id and its offset', () => {
    expect(completionFixture).toMatchObject({ timeZone: 'Asia/Kathmandu', utcOffsetMinutes: 345 });
    expect(accepts(completionSchema, without(completionFixture, 'timeZone'))).toBe(false);
    expect(accepts(completionSchema, without(completionFixture, 'utcOffsetMinutes'))).toBe(false);
    expect(accepts(completionSchema, withValue(completionFixture, 'utcOffsetMinutes', 900))).toBe(
      false,
    );
  });

  it('a zone the server may not know is still a completion: the offset stands in for it', () => {
    const fromANewZone = withValue(completionFixture, 'timeZone', 'America/Coyhaique');

    expect(accepts(completionSchema, fromANewZone)).toBe(true);
  });

  it('a completion carries an engine version and when it ended', () => {
    for (const field of ['engineVersion', 'completedAt', 'startedAt', 'serverOffsetMs']) {
      expect(accepts(completionSchema, without(completionFixture, field)), field).toBe(false);
    }
    expect(accepts(completionSchema, withValue(completionFixture, 'engineVersion', 0))).toBe(false);
    expect(accepts(completionSchema, withValue(completionFixture, 'engineVersion', '1'))).toBe(
      false,
    );
    expect(accepts(completionSchema, withValue(completionFixture, 'serverOffsetMs', null))).toBe(
      true,
    );
    expect(accepts(completionSchema, withValue(completionFixture, 'serverOffsetMs', 1.5))).toBe(
      false,
    );
    expect(
      accepts(completionSchema, withValue(completionFixture, 'serverOffsetMs', 4_000_000_000_000)),
    ).toBe(false);
    expect(
      accepts(
        completionSchema,
        withValue(completionFixture, 'completedAt', '2026-11-21T17:58:21+05:45'),
      ),
    ).toBe(false);
  });

  // A phone's clock can be set back while a session runs. That is for the server's plausibility
  // check to weigh; refusing it here would leave an honest completion stuck in the outbox.
  it('a completion whose clock went backwards is still a completion', () => {
    const clockSetBack = withValue(completionFixture, 'completedAt', '2026-11-21T12:09:00.000Z');

    expect(accepts(completionSchema, clockSetBack)).toBe(true);
  });

  it('an answer is a tagged answer or null', () => {
    expect(accepts(completionSchema, withFirstAnswer({ answer: null }))).toBe(true);

    expect(accepts(completionSchema, withFirstAnswer({ answer: 'c' }))).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ answer: { optionId: 'c' } }))).toBe(false);
    expect(
      accepts(
        completionSchema,
        withFirstAnswer({ answer: { type: 'hotspot', response: { x: 1, y: 2 } } }),
      ),
    ).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ answer: undefined }))).toBe(false);
  });

  it('elapsed time is whole milliseconds, and every answer says whether it was timed', () => {
    expect(accepts(completionSchema, withFirstAnswer({ elapsedMs: 0 }))).toBe(true);

    expect(accepts(completionSchema, withFirstAnswer({ elapsedMs: 12.5 }))).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ elapsedMs: -1 }))).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ elapsedMs: Number.NaN }))).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ elapsedMs: '4200' }))).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ timed: undefined }))).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ timed: 'yes' }))).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ pausedMs: 0.5 }))).toBe(false);
  });

  it('a question answered twice is refused, and so are no answers and too many', () => {
    const twice = withValue(completionFixture, 'answers', [firstAnswer, firstAnswer]);
    const tooMany = withValue(
      completionFixture,
      'answers',
      Array.from({ length: 51 }, (_, index) => ({
        ...firstAnswer,
        questionId: `q-${String(index)}`,
      })),
    );

    expect(accepts(completionSchema, twice)).toBe(false);
    expect(accepts(completionSchema, withValue(completionFixture, 'answers', []))).toBe(false);
    expect(accepts(completionSchema, tooMany)).toBe(false);
  });

  it('a completion refuses a field it does not know, such as a score claimed by the device', () => {
    expect(accepts(completionSchema, { ...completionFixture, totalPoints: 9999 })).toBe(false);
    expect(accepts(completionSchema, withFirstAnswer({ correct: true }))).toBe(false);
  });
});

describe('from a snapshot and a completion to the engine', () => {
  // The proof that a snapshot and a completion hold everything both sides score with.
  it('the engine’s evaluation of the completion fixture against the set fixture equals the result fixture', () => {
    const { rules } = globalDailySetFixture;
    const built = sessionItemsOf(globalDailySetFixture, completionFixture);
    if (!built.ok) throw new Error(`The fixtures do not fit: ${built.reason}.`);

    const evaluation = evaluateSession(mvpRegistry, built.items, rules.tunables, rules.scoring);

    expect(evaluation).toEqual(completionResultFixture.evaluation);
    expect(completionResultSchema.parse(completionResultFixture)).toEqual(completionResultFixture);
  });

  it('D5-01: the same holds for the Daily 5, whose result has no rank (DLY-06)', () => {
    if (completedDaily5SessionFixture.result === null) throw new Error('Not completed.');
    const { set } = daily5SessionFixture;
    const built = sessionItemsOf(set, daily5CompletionFixture);
    if (!built.ok) throw new Error(`The fixtures do not fit: ${built.reason}.`);

    const evaluation = evaluateSession(
      mvpRegistry,
      built.items,
      set.rules.tunables,
      set.rules.scoring,
    );

    expect(evaluation).toEqual(completedDaily5SessionFixture.result.evaluation);
    expect(completedDaily5SessionFixture.result.percentile).toBeNull();
    expect(sessionSchema.parse(completedDaily5SessionFixture)).toEqual(
      completedDaily5SessionFixture,
    );
  });

  it('items come in the order answered, each with the snapshot’s locale, multiplier and limit', () => {
    const reversed = { answers: [...completionFixture.answers].reverse() };
    const built = sessionItemsOf(globalDailySetFixture, reversed);
    if (!built.ok) throw new Error(built.reason);

    expect(built.items).toHaveLength(8);
    expect(built.items[0]).toEqual({
      question: globalDailySetFixture.questions[7]?.question,
      answer: { type: 'single_choice', response: { optionId: 'd' } },
      locale: 'en',
      difficultyMultiplier: 1.5,
      timing: { timed: true, elapsedMs: 5000, standardLimitMs: 20_000 },
    });
  });

  it('PLAY-02: a Relaxed answer becomes { timed: false }, carries no limit and earns no speed bonus', () => {
    const relaxed = {
      answers: completionFixture.answers.map((entry) => ({ ...entry, timed: false })),
    };
    const built = sessionItemsOf(globalDailySetFixture, relaxed);
    if (!built.ok) throw new Error(built.reason);

    expect(built.items.map((item) => item.timing)).toEqual(
      Array.from({ length: 8 }, () => ({ timed: false })),
    );

    const { rules } = globalDailySetFixture;
    const { score } = evaluateSession(mvpRegistry, built.items, rules.tunables, rules.scoring);
    expect(score.answers.every((answer) => answer.speedBonus === 0)).toBe(true);
  });

  it('sessionItemsOf refuses an id the set does not hold, a set question with no answer, and a repeat', () => {
    const { answers } = completionFixture;

    expect(
      sessionItemsOf(globalDailySetFixture, {
        answers: [...answers.slice(0, 7), { ...firstAnswer, questionId: 'q-from-elsewhere' }],
      }),
    ).toEqual({ ok: false, reason: 'unknown_question', questionId: 'q-from-elsewhere' });

    expect(sessionItemsOf(globalDailySetFixture, { answers: answers.slice(0, 7) })).toEqual({
      ok: false,
      reason: 'missing_question',
      questionId: 'q-symbol-w',
    });

    expect(sessionItemsOf(globalDailySetFixture, { answers: [...answers, firstAnswer] })).toEqual({
      ok: false,
      reason: 'repeated_question',
      questionId: 'q-largest-ocean',
    });
  });
});

describe('the result', () => {
  it('names the credited date, the XP earned, the percentile and the progress that follows', () => {
    for (const field of ['creditedDate', 'evaluation', 'xpEarned', 'percentile', 'progress']) {
      expect(accepts(completionResultSchema, without(completionResultFixture, field)), field).toBe(
        false,
      );
    }
    expect(
      accepts(completionResultSchema, withValue(completionResultFixture, 'percentile', null)),
    ).toBe(true);
    expect(
      accepts(completionResultSchema, withValue(completionResultFixture, 'percentile', 101)),
    ).toBe(false);
  });

  it('carries server time, as every session response does', () => {
    expect(accepts(completionResultSchema, without(completionResultFixture, 'serverTime'))).toBe(
      false,
    );
  });

  it('points are whole and never negative, and a grade keeps the engine’s rules', () => {
    const { evaluation } = completionResultFixture;
    const withScore = (score: object) =>
      withValue(completionResultFixture, 'evaluation', { ...evaluation, score });
    const withGrades = (grades: unknown[]) =>
      withValue(completionResultFixture, 'evaluation', { ...evaluation, grades });

    expect(
      accepts(completionResultSchema, withScore({ ...evaluation.score, totalPoints: 900.5 })),
    ).toBe(false);
    expect(
      accepts(completionResultSchema, withScore({ ...evaluation.score, totalPoints: -1 })),
    ).toBe(false);
    expect(accepts(completionResultSchema, withGrades([{ status: 'correct', credit: 0.5 }]))).toBe(
      false,
    );
  });
});

// The owner's ruling of 2026-11-30 (spec D13, §10.3, §10.5; ADR 0084): the timer setting never
// reaches scoring. An Untimed player's answers are `timed`, with no deadline, and only a play
// with no timer, Relaxed today, isn't.
describe('the Untimed timer setting is scored against the Standard limit', () => {
  const { rules } = globalDailySetFixture;

  const evaluate = (completion: Pick<Completion, 'answers'>) => {
    const built = sessionItemsOf(globalDailySetFixture, completion);
    if (!built.ok) throw new Error(`The fixtures do not fit: ${built.reason}.`);

    return {
      items: built.items,
      ...evaluateSession(mvpRegistry, built.items, rules.tunables, rules.scoring),
    };
  };

  /** The seventh answer: given 95 s into a 30 s limit, where the Standard player timed out. */
  const late = 6;

  /** The Untimed completion with its late answer changed, and what that answer then scores. */
  const lateAnswerWith = (change: object) =>
    evaluate({
      answers: untimedSettingCompletionFixture.answers.map((entry, index) =>
        index === late ? { ...entry, ...change } : entry,
      ),
    }).score.answers[late];

  it('the engine’s evaluation of the Untimed completion fixture equals its evaluation fixture', () => {
    const { grades, score } = evaluate(untimedSettingCompletionFixture);

    expect({ grades, score }).toEqual(untimedSettingEvaluationFixture);
  });

  it('D13: a correct answer far past the Standard limit is no timeout: it keeps its base points and its combo and earns no speed bonus', () => {
    const { items, grades, score } = evaluate(untimedSettingCompletionFixture);

    expect(untimedSettingCompletionFixture.answers[late]).toMatchObject({
      questionId: 'q-solitude-author',
      answer: { type: 'type_answer' },
      elapsedMs: 95_000,
      timed: true,
    });
    expect(items[late]?.timing).toEqual({
      timed: true,
      elapsedMs: 95_000,
      standardLimitMs: 30_000,
    });
    expect(grades[late]).toEqual({ status: 'correct', credit: 1 });
    expect(score.answers[late]).toEqual({
      base: 150,
      speedBonus: 0,
      combo: 10,
      total: 160,
      streak: 2,
    });
    // The run goes on through it: the next answer is the third in a row.
    expect(score.answers[late + 1]).toMatchObject({ combo: 20, streak: 3 });
  });

  it('D13: the setting does not reach the contract, so a Standard and an Untimed answer at the same moment are one entry and score the same', () => {
    const untimed = evaluate(untimedSettingCompletionFixture).score.answers;
    const standard = evaluate(completionFixture).score.answers;
    const inside = untimedSettingCompletionFixture.answers.flatMap((_, index) =>
      index === late ? [] : [index],
    );

    // An answer entry has no field for the timer setting, and refuses one.
    expect(accepts(completionSchema, withFirstAnswer({ timerSetting: 'untimed' }))).toBe(false);

    // So inside the limit there is nothing to tell the two players apart: the Untimed fixture's
    // answers there are the Standard fixture's, entry for entry, and each earns the same base
    // points and speed bonus in both sessions. Only what the late answer does to the run differs.
    for (const index of inside) {
      expect(untimedSettingCompletionFixture.answers[index]).toEqual(
        completionFixture.answers[index],
      );
      expect(untimed[index]?.base).toBe(standard[index]?.base);
      expect(untimed[index]?.speedBonus).toBe(standard[index]?.speedBonus);
    }
    expect(inside.filter((index) => (untimed[index]?.speedBonus ?? 0) > 0)).toHaveLength(6);
  });

  it('D13: an answer at the limit and one a millisecond after it score alike, and a Standard-setting timeout scores nothing', () => {
    const atTheLimit = { base: 150, speedBonus: 0, combo: 10, total: 160, streak: 2 };

    // 18 of 30 seconds left: 150 × 0.5 × 0.6 = 45.
    expect(lateAnswerWith({ elapsedMs: 12_000 })).toEqual({
      ...atTheLimit,
      speedBonus: 45,
      total: 205,
    });
    expect(lateAnswerWith({ elapsedMs: 30_000 })).toEqual(atTheLimit);
    expect(lateAnswerWith({ elapsedMs: 30_001 })).toEqual(atTheLimit);
    // With the Standard setting the limit is the deadline: the device sends `null` at 30 s.
    expect(lateAnswerWith({ answer: null, elapsedMs: 30_000 })).toEqual({
      base: 0,
      speedBonus: 0,
      combo: 0,
      total: 0,
      streak: 0,
    });
  });

  it('A11Y-08: an Untimed question never times out, so its answer may come days after it opened, up to a session’s seven', () => {
    const day = 86_400_000;

    expect(accepts(completionSchema, untimedSettingCompletionFixture)).toBe(true);
    expect(accepts(completionSchema, withFirstAnswer({ elapsedMs: 2 * day }))).toBe(true);
    expect(accepts(completionSchema, withFirstAnswer({ elapsedMs: 7 * day }))).toBe(true);
    expect(accepts(completionSchema, withFirstAnswer({ elapsedMs: 7 * day + 1 }))).toBe(false);
  });
});

import { describe, expect, it } from '@jest/globals';

import type { OpenSession } from './open-sessions';
import { placesOf } from './places';

const quiz = (sessionId: string): OpenSession => ({
  sessionId,
  quizId: `quiz-${sessionId}`,
  domain: 'science',
  at: 3,
  total: 10,
  answered: 2,
});
const [first, second] = [quiz('first'), quiz('second')];

const nothing = { dailyDone: false, daily5: false, challenge: false, quizzes: [] };
const everything = { dailyDone: false, daily5: true, challenge: true, quizzes: [first, second] };

// The order table of the canvas's Rules board, and ADR 0137 decisions 2 to 4.
describe('before the Global Daily', () => {
  it('Play holds the Global Daily, the left the Daily 5, the right a friend’s challenge', () => {
    expect(placesOf({ ...everything, type: 'regular' })).toEqual({
      play: 'global_daily',
      left: 'daily_5',
      right: 'challenge',
      explore: [first, second],
    });
  });

  it('the right holds the quiz left open when no challenge waits', () => {
    expect(placesOf({ ...everything, type: 'regular', challenge: false })).toEqual({
      play: 'global_daily',
      left: 'daily_5',
      right: 'quiz',
      explore: [second],
    });
  });

  it('the left is empty once the Daily 5 is done', () => {
    expect(placesOf({ ...everything, type: 'regular', daily5: false })).toMatchObject({
      play: 'global_daily',
      left: null,
      right: 'challenge',
    });
  });

  it('a First day player has only the Global Daily', () => {
    expect(placesOf({ ...everything, type: 'first_day' })).toEqual({
      play: 'global_daily',
      left: null,
      right: null,
      explore: [first, second],
    });
  });

  it('a Returning player has the Daily 5 on Play and the Global Daily on the left', () => {
    expect(placesOf({ ...everything, type: 'returning' })).toMatchObject({
      play: 'daily_5',
      left: 'global_daily',
      right: 'challenge',
    });
    expect(placesOf({ ...everything, type: 'returning', challenge: false }).right).toBe('quiz');
  });

  it('a Returning player has the Global Daily on Play once the Daily 5 is done', () => {
    expect(placesOf({ ...everything, type: 'returning', daily5: false })).toMatchObject({
      play: 'global_daily',
      left: null,
      right: 'challenge',
    });
  });

  it('a Returning player who began the Global Daily goes on with it, the Daily 5 on the left', () => {
    expect(placesOf({ ...everything, type: 'returning', dailyBegun: true })).toMatchObject({
      play: 'global_daily',
      left: 'daily_5',
    });
  });

  it('Play holds the Global Daily while every other part loads or has failed (ADR 0132)', () => {
    expect(placesOf({ ...nothing, type: undefined })).toEqual({
      play: 'global_daily',
      left: null,
      right: null,
      explore: [],
    });
  });
});

describe('after the Global Daily', () => {
  const done = { ...everything, dailyDone: true, type: 'regular' } as const;

  it('Play holds a friend’s challenge first, and the left the Daily 5', () => {
    expect(placesOf(done)).toEqual({
      play: 'challenge',
      left: 'daily_5',
      right: 'share',
      explore: [first, second],
    });
  });

  it('Play holds the Daily 5 next, and the left the quiz left open', () => {
    expect(placesOf({ ...done, challenge: false })).toEqual({
      play: 'daily_5',
      left: 'quiz',
      right: 'share',
      explore: [second],
    });
  });

  it('Play holds the quiz left open next, and the left Challenge a friend', () => {
    expect(placesOf({ ...done, challenge: false, daily5: false })).toEqual({
      play: 'quiz',
      left: 'send_challenge',
      right: 'share',
      explore: [second],
    });
  });

  it('Play holds Find another quiz when nothing is left', () => {
    expect(placesOf({ ...nothing, dailyDone: true, type: 'regular' })).toEqual({
      play: 'find_quiz',
      left: 'send_challenge',
      right: 'share',
      explore: [],
    });
  });

  it('the left holds the quiz left open once the Daily 5 is done, under a challenge on Play', () => {
    expect(placesOf({ ...done, daily5: false })).toMatchObject({
      play: 'challenge',
      left: 'quiz',
      explore: [second],
    });
  });

  it('a First day player has the same places as everyone', () => {
    expect(placesOf({ ...done, type: 'first_day' })).toEqual(placesOf(done));
  });

  it('a Returning player has the Daily 5 on Play before a friend’s challenge (ADR 0137)', () => {
    expect(placesOf({ ...done, type: 'returning' })).toMatchObject({
      play: 'daily_5',
      left: 'quiz',
      right: 'share',
    });
    expect(placesOf({ ...done, type: 'returning', daily5: false }).play).toBe('challenge');
  });
});

it('holds nothing twice, and every quiz left open on Today or on Explore, in every case', () => {
  const both = [false, true];
  for (const type of [
    'first_day',
    'building',
    'regular',
    'occasional',
    'returning',
    undefined,
  ] as const)
    for (const dailyDone of both)
      for (const daily5 of both)
        for (const challenge of both)
          for (const quizzes of [[], [first], [first, second]]) {
            const places = placesOf({ type, dailyDone, daily5, challenge, quizzes });
            const held = [places.play, places.left, places.right].filter((thing) => thing !== null);
            expect(new Set(held).size).toBe(held.length);
            expect(places.explore).toEqual(held.includes('quiz') ? quizzes.slice(1) : quizzes);
          }
});

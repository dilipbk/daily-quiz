import { specTimingConfig } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import * as z from 'zod';
import { cardOf, decodeCursor, encodeCursor, tagOf } from '../src/content/catalogue.ts';

// BE-13, ADR 0114: the pure rules of the catalogue. The endpoints are in catalogue.db.test.ts.

const question = (parts: Partial<Parameters<typeof cardOf>[0][number]> = {}) => ({
  type: 'single_choice',
  hasMediaOrMath: false,
  difficulty: 'medium' as const,
  regionTags: [],
  ...parts,
});

describe('ADR 0114: a quiz card', () => {
  it('counts its questions and sums their Standard limits (spec §10.3)', () => {
    const card = cardOf(
      [
        question(), // 20 s
        question({ type: 'type_answer' }), // 30 s
        question({ type: 'ordering', hasMediaOrMath: true }), // 30 s + 10 s
      ],
      specTimingConfig,
    );
    expect(card.questionCount).toBe(3);
    expect(card.estimatedSeconds).toBe(90);
  });

  it('names each question type once, in play order', () => {
    const types = ['true_false', 'single_choice', 'true_false', 'ordering'];
    expect(
      cardOf(
        types.map((type) => question({ type })),
        specTimingConfig,
      ).questionTypes,
    ).toEqual(['true_false', 'single_choice', 'ordering']);
  });

  it.each([
    [['easy', 'easy', 'hard'], 'medium'], // 5/3
    [['easy', 'easy', 'medium'], 'easy'], // 4/3
    [['easy', 'medium'], 'medium'], // 1.5: a tie goes to the harder
    [['medium', 'hard'], 'hard'], // 2.5
    [['hard'], 'hard'],
  ] as const)('the difficulty of %j is %s', (difficulties, expected) => {
    const card = cardOf(
      difficulties.map((difficulty) => question({ difficulty })),
      specTimingConfig,
    );
    expect(card.difficulty).toBe(expected);
  });

  it("holds its questions' region tags once each, sorted (L10N-06)", () => {
    const card = cardOf(
      [question({ regionTags: ['NO', 'GB'] }), question(), question({ regionTags: ['GB'] })],
      specTimingConfig,
    );
    expect(card.regionTags).toEqual(['GB', 'NO']);
  });
});

describe('EXP-05: a cursor', () => {
  const shape = z.tuple([z.iso.datetime({ precision: 6 }), z.string()]);

  it('round-trips what the last row held, and fits a URL', () => {
    const cursor = encodeCursor(['2026-12-13T10:00:00.123456Z', 'quiz-a']);
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(shape, cursor)).toEqual(['2026-12-13T10:00:00.123456Z', 'quiz-a']);
  });

  it('none is no place to start from', () => {
    expect(decodeCursor(shape, undefined)).toBeUndefined();
  });

  it.each([
    ['not base64url JSON', 'b2Zmc2V0'],
    ['an object', encodeCursor({ created: 'now' })],
    ['too few parts', encodeCursor(['2026-12-13T10:00:00.123456Z'])],
    ['too many parts', encodeCursor(['2026-12-13T10:00:00.123456Z', 'a', 'b'])],
    ['no timestamp', encodeCursor(["'; DROP TABLE content_items; --", 'a'])],
  ])('%s is refused as an invalid request', (_, cursor) => {
    expect(() => decodeCursor(shape, cursor)).toThrow(
      expect.objectContaining({ code: 'invalid_request' }),
    );
  });
});

describe('ADR 0114: a tag', () => {
  it('is the same for the same body and differs on any change', () => {
    const body = { items: [{ id: 'a', version: 1 }], nextCursor: null };
    expect(tagOf(body)).toBe(tagOf(structuredClone(body)));
    expect(tagOf(body)).toMatch(/^[0-9a-f]{32}$/);
    expect(tagOf({ ...body, nextCursor: 'x' })).not.toBe(tagOf(body));
    expect(tagOf({ items: [{ id: 'a', version: 2 }], nextCursor: null })).not.toBe(tagOf(body));
  });
});

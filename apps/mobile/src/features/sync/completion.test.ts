import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { completionSchema } from '@repo/contracts';
import { correct, incorrect } from '@repo/quiz-engine';

import { storage } from '../../lib/storage';
import type { GivenAnswer } from '../session/session-machine';
import { completionOf } from './completion';
import { measureServerTime } from './server-clock';

jest.mock('../../lib/local-day', () => ({ deviceZone: () => 'America/New_York' }));

// New York's offset at an instant: -240 in summer time, -300 in winter.
jest.spyOn(Date.prototype, 'getTimezoneOffset').mockImplementation(function (this: Date) {
  return this.getTime() < Date.parse('2026-11-01T06:00:00Z') ? 240 : 300;
});

const given = (questionId: string, elapsedMs: number, right = true, pausedMs = 0): GivenAnswer => ({
  questionId,
  answer: { type: 'single_choice', response: { optionId: 'a' } },
  grade: right ? correct() : incorrect(),
  elapsedMs,
  pausedMs,
  timed: true,
});

afterEach(() => {
  storage.remove('serverOffsetMs');
});

describe('the completion a finished daily sends (OFF-03, OFF-04)', () => {
  it('is a body the contract accepts, one entry per answer, in the order answered', () => {
    const { completion } = completionOf(
      [given('q2', 4201, true, 1500), given('q1', 9000, false)],
      Date.parse('2026-12-20T14:00:00Z'),
      Date.parse('2026-12-20T14:01:00Z'),
    );
    expect(completionSchema.parse(completion)).toEqual(completion);
    expect(completion).toMatchObject({
      engineVersion: 1,
      startedAt: '2026-12-20T14:00:00.000Z',
      completedAt: '2026-12-20T14:01:00.000Z',
      serverOffsetMs: null,
      timeZone: 'America/New_York',
      utcOffsetMinutes: -300,
    });
    expect(completion.answers).toEqual([
      {
        questionId: 'q2',
        answer: given('q2', 0).answer,
        elapsedMs: 4201,
        timed: true,
        pausedMs: 1500,
      },
      {
        questionId: 'q1',
        answer: given('q1', 0).answer,
        elapsedMs: 9000,
        timed: true,
        pausedMs: 0,
      },
    ]);
  });

  it('credits the date it finished on, in the device zone, across midnight (STK-03)', () => {
    // 23:59 on the 19th in New York, finished at 00:01 on the 20th.
    const { creditedDate } = completionOf(
      [given('q1', 1000)],
      Date.parse('2026-12-20T04:59:00Z'),
      Date.parse('2026-12-20T05:01:00Z'),
    );
    expect(creditedDate).toBe('2026-12-20');
  });

  it('takes the offset at the moment it finished, across a DST change', () => {
    // Started in summer time, finished an hour after New York fell back on 1 November.
    const { completion, creditedDate } = completionOf(
      [given('q1', 1000)],
      Date.parse('2026-11-01T05:30:00Z'),
      Date.parse('2026-11-01T07:00:00Z'),
    );
    expect(completion.utcOffsetMinutes).toBe(-300);
    expect(creditedDate).toBe('2026-11-01');
  });

  it('carries the last measured offset of the server clock', () => {
    // Sent at 1 000 000, answered at 1 000 400: the server's time is for the midpoint.
    measureServerTime(new Date(1_000_200 + 90_000).toISOString(), 1_000_000, 1_000_400);
    const { completion } = completionOf([given('q1', 1000)], 0, Date.parse('2026-12-20T14:01:00Z'));
    expect(completion.serverOffsetMs).toBe(90_000);
  });
});

import type { Completion, PlayMode } from '@repo/contracts';
import {
  completionFixture,
  completionResultFixture,
  untimedSettingCompletionFixture,
  untimedSettingEvaluationFixture,
} from '@repo/contracts/fixtures';
import { describe, expect, it } from 'vitest';
import { creditedInstant, isRanked, signalsOf } from '../src/sessions/plausibility.ts';

// SEC-05, ADR 0121: what v0 can tell from one completion and the server's own two times.

const { grades } = completionResultFixture.evaluation;

/** The fixture's signals with `changes` over it: a Global Daily's, in Standard. */
const signals = (changes: Partial<Completion>, mode: PlayMode = 'standard') =>
  signalsOf({ mode, completion: { ...completionFixture, ...changes }, grades, inRange: true });

/** The fixture's answers with the first one changed. */
const firstAnswer = (changes: Partial<Completion['answers'][number]>): Partial<Completion> => ({
  answers: completionFixture.answers.map((entry, i) =>
    i === 0 ? { ...entry, ...changes } : entry,
  ),
});

const untimed = completionFixture.answers.map((entry) => ({ ...entry, timed: false }));

describe('signalsOf (SEC-05)', () => {
  it('an honest completion raises none', () => {
    expect(signals({})).toEqual([]);
    expect(
      signals(
        {
          answers: untimed.map((e) => ({
            ...e,
            answer: { type: 'true_false', response: { value: true } },
          })),
        },
        'relaxed',
      ),
    ).toEqual([]);
  });

  it('SEC-05, ADR 0084: an answer 95 seconds into a 30-second limit raises no signal', () => {
    expect(
      signalsOf({
        mode: 'standard',
        completion: untimedSettingCompletionFixture,
        grades: untimedSettingEvaluationFixture.grades,
        inRange: true,
      }),
    ).toEqual([]);
  });

  it("timed_mismatch: an answer's timed disagrees with the session's mode", () => {
    expect(signals(firstAnswer({ timed: false }))).toEqual(['timed_mismatch']);
    expect(signals({}, 'relaxed')).toContain('timed_mismatch');
    expect(signals(firstAnswer({ timed: false }), 'practice')).toEqual(['timed_mismatch']);
  });

  it('unanswered_untimed: no answer in a play with no timer', () => {
    expect(signals({ answers: untimed }, 'relaxed')).toEqual(['unanswered_untimed']);
  });

  it('too_fast: a correct answer under 200 ms, and not a wrong one or one at 200 ms', () => {
    expect(signals(firstAnswer({ elapsedMs: 199 }))).toEqual(['too_fast']);
    expect(signals(firstAnswer({ elapsedMs: 200 }))).toEqual([]);
    const wrong = completionFixture.answers.map((entry, i) =>
      grades[i]?.status === 'incorrect' ? { ...entry, elapsedMs: 0 } : entry,
    );
    expect(signals({ answers: wrong })).toEqual([]);
  });

  it('clock_reversed: the session ended before it started', () => {
    expect(signals({ startedAt: '2026-11-21T12:13:21.901Z' })).toEqual(['clock_reversed']);
  });

  it('completed_at_out_of_range: the claimed instant was not believed', () => {
    expect(
      signalsOf({ mode: 'standard', completion: completionFixture, grades, inRange: false }),
    ).toEqual(['completed_at_out_of_range']);
  });

  it('unknown_zone: the server does not know the zone, whatever the offset', () => {
    expect(signals({ timeZone: 'Mars/Olympus' })).toEqual(['unknown_zone']);
  });

  it("offset_not_of_zone: a known zone's offset is another", () => {
    expect(signals({ utcOffsetMinutes: 330 })).toEqual(['offset_not_of_zone']);
    expect(signals({ timeZone: 'Etc/UTC', utcOffsetMinutes: 0 })).toEqual([]);
    expect(signals({ timeZone: 'America/St_Johns', utcOffsetMinutes: -210 })).toEqual([]);
  });

  it('only too_fast takes a completion out of the ranking', () => {
    expect(isRanked(['timed_mismatch', 'clock_reversed', 'unknown_zone'])).toBe(true);
    expect(isRanked(['unknown_zone', 'too_fast'])).toBe(false);
  });
});

describe('creditedInstant (OFF-04, ADR 0121)', () => {
  const createdAtMs = Date.parse('2026-11-21T12:00:00.000Z');
  const receivedAtMs = Date.parse('2026-11-23T12:00:00.000Z');
  const claimed = (completedAt: string, serverOffsetMs: number | null = null) =>
    creditedInstant({ completedAt, serverOffsetMs }, createdAtMs, receivedAtMs);
  const believed = (iso: string) => ({ instantMs: Date.parse(iso), inRange: true });
  const arrival = { instantMs: receivedAtMs, inRange: false };

  it("is the device's instant, corrected by its measured offset", () => {
    expect(claimed('2026-11-21T13:00:00.000Z')).toEqual(believed('2026-11-21T13:00:00.000Z'));
    expect(claimed('2026-11-21T13:00:00.000Z', -1840)).toEqual(
      believed('2026-11-21T12:59:58.160Z'),
    );
  });

  it('is never before the session or after the arrival: a claim within 5 minutes is held to them', () => {
    expect(claimed('2026-11-21T11:55:00.000Z')).toEqual(believed('2026-11-21T12:00:00.000Z'));
    expect(claimed('2026-11-23T12:05:00.000Z')).toEqual(believed('2026-11-23T12:00:00.000Z'));
  });

  it('is the arrival when the claim is over 5 minutes before the session or after the arrival', () => {
    expect(claimed('2026-11-21T11:54:59.999Z')).toEqual(arrival);
    expect(claimed('2026-11-23T12:05:00.001Z')).toEqual(arrival);
    expect(claimed('0000-01-01T00:00:00.000Z', -3_200_000_000_000)).toEqual(arrival);
  });
});

import type { PlayMode } from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import { sessionToPlay } from '../src/sessions/quiz-attempts.ts';

// ADR 0124: what a request to play a quiz gets, from the player's sessions of it.

const NOW = Date.parse('2026-12-17T12:00:00.000Z');
const COMPLETED = { result: 'a result' };

const play = (
  mode: PlayMode,
  attempt: number,
  state: 'open' | 'expired' | 'completed',
  lastAttempt = attempt,
) => ({
  mode,
  attempt,
  lastAttempt,
  // The instant it expires is the first at which it is not open.
  expiresAt: new Date(state === 'open' ? NOW + 1 : NOW),
  completion: state === 'completed' ? COMPLETED : null,
});

describe('ADR 0124: the session a request for a quiz gets', () => {
  it.each([
    ['standard', 'no session', [], { attempt: 1 }],
    ['relaxed', 'an expired first play', [play('standard', 1, 'expired')], { attempt: 2 }],
    ['relaxed', 'an open first play in Standard', [play('standard', 1, 'open')], { held: 1 }],
    ['standard', 'a completed first play', [play('relaxed', 1, 'completed')], { held: 1 }],
    [
      'standard',
      'a completed first play and an open replay',
      [play('standard', 1, 'completed', 2), play('practice', 2, 'open')],
      { held: 1 },
    ],
    ['practice', 'no session', [], { refused: 'quiz_not_completed' }],
    [
      'practice',
      'an open first play',
      [play('standard', 1, 'open')],
      { refused: 'quiz_not_completed' },
    ],
    ['practice', 'a completed first play', [play('standard', 1, 'completed')], { attempt: 2 }],
    [
      'practice',
      'an open replay',
      [play('standard', 1, 'completed', 2), play('practice', 2, 'open')],
      { held: 2 },
    ],
    [
      'practice',
      'a completed replay',
      [play('standard', 1, 'completed', 3), play('practice', 3, 'completed')],
      { attempt: 4 },
    ],
    [
      'practice',
      'an expired replay',
      [play('standard', 1, 'completed', 2), play('practice', 2, 'expired')],
      { attempt: 3 },
    ],
    // Attempt 1 expired, attempt 2 was started, then attempt 1's completion arrived.
    [
      'standard',
      'an open first play and an older one completed late',
      [play('relaxed', 2, 'open'), play('standard', 1, 'completed', 2)],
      { held: 1 },
    ],
    [
      'practice',
      'an open first play and an older one completed late',
      [play('relaxed', 2, 'open'), play('standard', 1, 'completed', 2)],
      { attempt: 3 },
    ],
  ] as const)('%s with %s', (mode, _sessions, rows, expected) => {
    const found = sessionToPlay(rows, mode, NOW);
    expect('held' in found ? { held: found.held.attempt } : found).toEqual(expected);
  });
});

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { globalDailySetFixture } from '@repo/contracts/fixtures';
import { createActor } from 'xstate';

import { haptics } from '../../lib/haptics';
import { sessionMachine } from './session-machine';

const correct = jest.spyOn(haptics, 'correct').mockImplementation(() => undefined);
const wrong = jest.spyOn(haptics, 'wrong').mockImplementation(() => undefined);

const { questions, rules } = globalDailySetFixture;
// The largest ocean (c), the Python code (b) and the symbol W (d).
const choices = questions.filter(({ question }) => question.type === 'single_choice');
const pick = (optionId: string) =>
  ({ type: 'SUBMIT', answer: { type: 'single_choice', response: { optionId } } }) as const;

function start() {
  const actor = createActor(sessionMachine, {
    input: { questions: choices, tunables: rules.tunables },
  });
  actor.start();
  wait(250);
  return actor;
}
const wait = (ms: number) => {
  jest.advanceTimersByTime(ms);
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('the session machine (PLAY-03)', () => {
  it('locks for 150 ms, reveals for 600 ms, then explains', () => {
    const actor = start();
    const state = () => actor.getSnapshot().value;
    expect(state()).toEqual({ presenting: 'open' });
    actor.send(pick('c'));
    expect(state()).toBe('locked');
    wait(149);
    expect(state()).toBe('locked');
    wait(1);
    expect(state()).toBe('revealing');
    wait(599);
    expect(state()).toBe('revealing');
    wait(1);
    expect(state()).toBe('explaining');
    wait(60_000);
    expect(state()).toBe('explaining');
  });

  it('keeps the first answer when a second tap follows it', () => {
    const actor = start();
    actor.send(pick('c'));
    actor.send(pick('a'));
    wait(750);
    actor.send(pick('a'));
    expect(actor.getSnapshot().context.answers).toEqual([
      {
        questionId: 'q-largest-ocean',
        answer: { type: 'single_choice', response: { optionId: 'c' } },
        grade: expect.objectContaining({ status: 'correct' }),
        elapsedMs: 250,
      },
    ]);
  });

  it('plays one haptic per answer, when the result shows and not before', () => {
    const actor = start();
    actor.send(pick('c'));
    wait(149);
    expect(correct).not.toHaveBeenCalled();
    wait(601);
    expect(correct).toHaveBeenCalledTimes(1);
    actor.send({ type: 'NEXT' });
    wait(250);
    actor.send(pick('a'));
    wait(750);
    expect(wrong).toHaveBeenCalledTimes(1);
    expect(correct).toHaveBeenCalledTimes(1);
  });

  it('moves on once for a double Next, and finishes after the last question', () => {
    const actor = start();
    for (const [index, optionId] of ['c', 'a', 'd'].entries()) {
      wait(250);
      expect(actor.getSnapshot()).toMatchObject({
        value: { presenting: 'open' },
        context: { index },
      });
      actor.send(pick(optionId));
      wait(750);
      actor.send({ type: 'NEXT' });
      actor.send({ type: 'NEXT' });
    }
    const { status, value, context } = actor.getSnapshot();
    expect({ status, value }).toEqual({ status: 'done', value: 'finished' });
    expect(context.answers.map(({ grade }) => grade.status)).toEqual([
      'correct',
      'incorrect',
      'correct',
    ]);
  });

  it('times each answer from its question to the tap, the explanation left out', () => {
    const actor = start();
    wait(1750);
    actor.send(pick('c'));
    wait(750);
    wait(30_000);
    actor.send({ type: 'NEXT' });
    wait(5000);
    actor.send(pick('b'));
    expect(actor.getSnapshot().context.answers.map(({ elapsedMs }) => elapsedMs)).toEqual([
      2000, 5000,
    ]);
  });
});

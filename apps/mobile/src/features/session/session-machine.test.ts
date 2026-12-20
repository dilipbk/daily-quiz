import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { globalDailySetFixture } from '@repo/contracts/fixtures';
import { AccessibilityInfo } from 'react-native';
import { createActor } from 'xstate';

import { haptics } from '../../lib/haptics';
import { sound } from '../../lib/sound';
import type { TimerSetting } from '../../lib/timer-setting';
import { pointsOf, sessionMachine, type GivenAnswer } from './session-machine';

const correct = jest.spyOn(haptics, 'correct').mockImplementation(() => undefined);
const wrong = jest.spyOn(haptics, 'wrong').mockImplementation(() => undefined);
const tickHaptic = jest.spyOn(haptics, 'tick').mockImplementation(() => undefined);
const tickSound = jest.spyOn(sound, 'tick').mockImplementation(() => undefined);
const countdown = jest.spyOn(sound, 'countdown').mockImplementation(() => undefined);
const correctSound = jest.spyOn(sound, 'correct').mockImplementation(() => undefined);
const wrongSound = jest.spyOn(sound, 'wrong').mockImplementation(() => undefined);

const { questions, rules } = globalDailySetFixture;
// The largest ocean (c), the Python code (b) and the symbol W (d); each has a 20 s Standard limit.
const choices = questions.filter(({ question }) => question.type === 'single_choice');
const pick = (optionId: string) =>
  ({ type: 'SUBMIT', answer: { type: 'single_choice', response: { optionId } } }) as const;

const finish = jest.fn<(answers: readonly GivenAnswer[]) => void>();
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

/** A session past its intro, on the first question as it becomes answerable. */
function start(timer: TimerSetting = 'standard') {
  const actor = createActor(
    sessionMachine.provide({
      actions: {
        finish: ({ context }) => {
          finish(context.answers);
        },
      },
    }),
    { input: { questions: choices, tunables: rules.tunables, timer } },
  );
  actor.start();
  if (timer !== 'untimed') wait(3000);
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

describe('the intro (§10.2 intro)', () => {
  it('counts 3, 2, 1 with a sound each second, then presents the first question', () => {
    const actor = createActor(sessionMachine, {
      input: { questions: choices, tunables: rules.tunables, timer: 'standard' },
    });
    actor.start();
    expect(actor.getSnapshot().value).toEqual({ intro: 'three' });
    expect(countdown).toHaveBeenCalledTimes(1);
    wait(2999);
    expect(actor.getSnapshot().value).toEqual({ intro: 'one' });
    expect(countdown).toHaveBeenCalledTimes(3);
    wait(1);
    expect(actor.getSnapshot().matches('presenting')).toBe(true);
  });

  it('is skipped with the Untimed setting (DS-04 decision 16)', () => {
    const actor = createActor(sessionMachine, {
      input: { questions: choices, tunables: rules.tunables, timer: 'untimed' },
    });
    actor.start();
    expect(actor.getSnapshot().matches('presenting')).toBe(true);
    expect(countdown).not.toHaveBeenCalled();
  });
});

describe('the answer rhythm (PLAY-03, §10.4)', () => {
  it('locks for 150 ms, reveals for 600 ms, then explains', () => {
    const actor = start();
    const state = () => actor.getSnapshot().value;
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

  it('ignores a tap in the first 250 ms of a question, which a double tap on Next would send', () => {
    const actor = start();
    actor.send(pick('c'));
    wait(750);
    actor.send({ type: 'NEXT' });
    wait(249);
    actor.send(pick('a'));
    expect(actor.getSnapshot().context.answers).toHaveLength(1);
    wait(1);
    actor.send(pick('a'));
    expect(actor.getSnapshot().context.answers).toHaveLength(2);
  });

  it('keeps the first answer when a second tap follows it, as the completion entry', () => {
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
        pausedMs: 0,
        timed: true,
      },
    ]);
  });

  it('plays one haptic and one sound per answer, when the result shows and not before', () => {
    const actor = start();
    actor.send(pick('c'));
    wait(149);
    expect(correct).not.toHaveBeenCalled();
    wait(601);
    expect(correct).toHaveBeenCalledTimes(1);
    expect(correctSound).toHaveBeenCalledTimes(1);
    actor.send({ type: 'NEXT' });
    wait(250);
    actor.send(pick('a'));
    wait(750);
    expect(wrong).toHaveBeenCalledTimes(1);
    expect(wrongSound).toHaveBeenCalledTimes(1);
    expect(correct).toHaveBeenCalledTimes(1);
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

describe('the clock (§10.3)', () => {
  it('times out at the Standard limit with no answer, which the reveal shows as unanswered', () => {
    const actor = start();
    wait(20_000 - 250 - 1);
    expect(actor.getSnapshot().matches('presenting')).toBe(true);
    wait(1);
    expect(actor.getSnapshot().value).toBe('locked');
    expect(actor.getSnapshot().context.answers).toEqual([
      expect.objectContaining({
        answer: null,
        grade: expect.objectContaining({ status: 'unanswered' }),
        elapsedMs: 20_000,
      }),
    ]);
    wait(750);
    expect(wrong).toHaveBeenCalledTimes(1);
  });

  it('runs twice as long with Extended time ×2, still timed against the Standard limit (D13)', () => {
    const actor = start('x2');
    wait(39_749);
    expect(actor.getSnapshot().matches('presenting')).toBe(true);
    wait(1);
    expect(actor.getSnapshot().context.answers[0]).toMatchObject({ answer: null, timed: true });
  });

  it('never times out with the Untimed setting, and still counts the time (D13)', () => {
    const actor = start('untimed');
    wait(3_600_000);
    actor.send(pick('c'));
    expect(actor.getSnapshot().context.answers[0]).toMatchObject({
      elapsedMs: 3_600_250,
      timed: true,
    });
    expect(tickHaptic).not.toHaveBeenCalled();
  });

  it('ticks once in each of the last 3 seconds, with a sound, and stops at the answer', () => {
    const actor = start();
    wait(17_000 - 250 - 1);
    expect(tickHaptic).not.toHaveBeenCalled();
    wait(1);
    expect(tickHaptic).toHaveBeenCalledTimes(1);
    wait(1000);
    expect(tickHaptic).toHaveBeenCalledTimes(2);
    expect(tickSound).toHaveBeenCalledTimes(2);
    actor.send(pick('c'));
    wait(5000);
    expect(tickHaptic).toHaveBeenCalledTimes(2);
  });

  it('announces the warning at 5 seconds left and time up, and nothing else on the way', () => {
    start();
    wait(15_000 - 250 - 1);
    expect(announce).not.toHaveBeenCalled();
    wait(1);
    expect(announce).toHaveBeenLastCalledWith('5 seconds left');
    wait(5000);
    expect(announce.mock.calls).toEqual([['5 seconds left'], ['Time’s up']]);
  });

  it('changes no state on a tick, so the screen has nothing to render', () => {
    const actor = start();
    wait(16_000);
    const before = actor.getSnapshot();
    wait(3000);
    expect(tickHaptic).toHaveBeenCalledTimes(3);
    expect(actor.getSnapshot().value).toEqual(before.value);
    expect(actor.getSnapshot().context).toBe(before.context);
  });
});

describe('finishing (§10.2 finishing)', () => {
  it('hands every answer over once after the last question, for a double Next too', () => {
    const actor = start();
    for (const [index, optionId] of ['c', 'a', 'd'].entries()) {
      expect(actor.getSnapshot().context.index).toBe(index);
      actor.send(pick(optionId));
      wait(750);
      actor.send({ type: 'NEXT' });
      actor.send({ type: 'NEXT' });
      wait(250);
    }
    expect(actor.getSnapshot().status).toBe('done');
    expect(finish).toHaveBeenCalledTimes(1);
    expect(finish.mock.calls[0]?.[0].map(({ grade }) => grade.status)).toEqual([
      'correct',
      'incorrect',
      'correct',
    ]);
  });
});

describe('points (§10.5)', () => {
  it('score each answer with the speed bonus measured on the Standard limit, under every timer (D13)', () => {
    for (const timer of ['standard', 'x2', 'untimed'] as const) {
      const actor = start(timer);
      // Base 100 × 0.8 = 80, and a quarter of the limit gone: 80 × 50% × 0.75 = 30.
      wait(4750);
      actor.send(pick('c'));
      expect(pointsOf(actor.getSnapshot().context.answers, choices, rules.scoring)).toBe(110);
      actor.stop();
    }
  });

  it('gives nothing for a timeout', () => {
    const actor = start();
    wait(20_000);
    expect(pointsOf(actor.getSnapshot().context.answers, choices, rules.scoring)).toBe(0);
  });
});

describe('waiting for the pictures (DS-04 ruling 7)', () => {
  const pictured = questions.filter(({ question }) => question.type === 'image_choice');
  const begin = () => {
    const actor = createActor(sessionMachine, {
      input: { questions: pictured, tunables: rules.tunables, timer: 'standard' },
    });
    actor.start();
    wait(3000);
    return actor;
  };
  const pickPicture = {
    type: 'SUBMIT',
    answer: { type: 'image_choice', response: { optionId: 'b' } },
  } as const;

  it('holds the clock up to 5 s while they load, and logs the wait as pause time', () => {
    const actor = begin();
    expect(actor.getSnapshot().matches({ presenting: 'waiting' })).toBe(true);
    wait(5000);
    expect(actor.getSnapshot().matches({ presenting: 'running' })).toBe(true);
    wait(1000);
    actor.send(pickPicture);
    expect(actor.getSnapshot().context.answers[0]).toMatchObject({
      elapsedMs: 1000,
      pausedMs: 5000,
    });
  });

  it('runs the clock once they have loaded, even if they loaded before the question showed', () => {
    const actor = createActor(sessionMachine, {
      input: { questions: pictured, tunables: rules.tunables, timer: 'standard' },
    });
    actor.start();
    actor.send({ type: 'MEDIA_READY', questionId: pictured[0]?.id ?? '' });
    wait(3000);
    expect(actor.getSnapshot().matches({ presenting: 'running' })).toBe(true);
  });

  it('takes an answer while they load (DS-04 decision 23)', () => {
    const actor = begin();
    wait(800);
    actor.send(pickPicture);
    expect(actor.getSnapshot().context.answers[0]).toMatchObject({ elapsedMs: 0, pausedMs: 800 });
  });
});

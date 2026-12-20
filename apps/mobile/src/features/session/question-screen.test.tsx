import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { globalDailySetFixture } from '@repo/contracts/fixtures';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Image } from 'expo-image';
import { Profiler } from 'react';
import { AccessibilityInfo } from 'react-native';

import '../../lib/i18n';
import type { TimerSetting } from '../../lib/timer-setting';
import { setFontScale } from '../../set-font-scale';
import { QuestionScreen } from './question-screen';
import type { GivenAnswer } from './session-machine';

const { questions, rules } = globalDailySetFixture;
// Three questions of 20 s: the largest ocean, the Python code and the symbol W.
const choices = questions.filter(({ question }) => question.type === 'single_choice');
const announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const screenReader = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled');

const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
let commits = 0;

async function play(timer: TimerSetting = 'standard', set = choices) {
  const onFinish = jest.fn<(answers: readonly GivenAnswer[]) => void>();
  await render(
    <Profiler
      id="session"
      onRender={() => {
        commits += 1;
      }}
    >
      <QuestionScreen
        title="Today’s quiz"
        questions={set}
        tunables={rules.tunables}
        scoring={rules.scoring}
        timer={timer}
        exitMessage={() => ({ body: '', destructive: false })}
        onLeave={() => undefined}
        onFinish={onFinish}
      />
    </Profiler>,
  );
  return { onFinish };
}

beforeEach(() => {
  jest.useFakeTimers();
  setFontScale(1);
  screenReader.mockResolvedValue(false);
  commits = 0;
  jest.clearAllMocks();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('the timed session (PLAY-03, §10.2, §10.3)', () => {
  it('covers the first question with a 3-2-1 that is said once, then shows it', async () => {
    await play();
    // Said by its heading, where focus lands, so no announcement talks over it.
    expect(
      screen.getByRole('header', {
        name: 'Today’s quiz. 3 questions. The first one starts in 3 seconds.',
      }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Starts in 3 seconds')).toBeTruthy();
    expect(screen.queryByRole('header', { name: /^Question 1 of 3/ })).toBeNull();
    await wait(1000);
    expect(screen.getByLabelText('Starts in 2 seconds')).toBeTruthy();
    await wait(2000);
    expect(screen.getByRole('header', { name: /^Question 1 of 3/ })).toBeTruthy();
    expect(announced).not.toHaveBeenCalled();
  });

  it('shows the clock, the progress and the points in the header (§9.2)', async () => {
    await play('x1.5');
    await wait(3250);
    expect(screen.getByRole('timer', { name: /^Timer/ })).toBeTruthy();
    expect(screen.getByText('×1.5')).toBeTruthy();
    expect(screen.getByLabelText('Question 1 of 3. 0 correct, 0 incorrect.')).toBeTruthy();
    expect(screen.getByLabelText('0 points')).toBeTruthy();
  });

  it('has no 3-2-1 and no clock with the Untimed setting (A11Y-08)', async () => {
    await play('untimed');
    await wait(250);
    expect(screen.getByRole('header', { name: /^Question 1 of 3/ })).toBeTruthy();
    expect(screen.queryByRole('timer')).toBeNull();
    await wait(3_600_000);
    expect(screen.getByRole('header', { name: /^Question 1 of 3/ })).toBeTruthy();
  });

  it('says time ran out, shows the answer, and marks the question incorrect (DS-04 ruling 8)', async () => {
    await play();
    await wait(3000 + 20_000 + 750);
    expect(
      screen.getByRole('header', { name: 'Time’s up. The answer is Pacific Ocean.' }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Question 2 of 3. 0 correct, 1 incorrect.')).toBeTruthy();
    expect(announced.mock.calls).toEqual([['5 seconds left'], ['Time’s up']]);
  });

  it('renders nothing while the clock runs, through the warning and every tick (roadmap §7)', async () => {
    await play();
    await wait(3000 + 250);
    const before = commits;
    // A second at a time, so a render on any tick would be a commit of its own.
    for (let second = 0; second < 19; second += 1) await wait(1000);
    await wait(750 - 1);
    expect(commits).toBe(before);
  });

  it('scores each answer at its reveal, not at the tap (§10.5)', async () => {
    await play();
    await wait(3000 + 5000);
    // Base 80, and a quarter of the limit gone: 80 × 50% × 0.75 = 30.
    await fireEvent.press(screen.getByRole('button', { name: 'Pacific Ocean' }));
    expect(screen.getByLabelText('0 points')).toBeTruthy();
    await wait(750);
    expect(screen.getByLabelText('110 points')).toBeTruthy();
  });

  describe('with pictures to load (§10.7)', () => {
    const pictured = questions.filter(({ question }) => question.type === 'image_choice');
    const prefetch = jest.spyOn(Image, 'prefetch');
    const clock = () =>
      (screen.getByRole('timer').props.accessibilityValue as { text: string }).text;

    it('holds the clock while they load', async () => {
      prefetch.mockReturnValue(new Promise(() => undefined));
      await play('standard', pictured);
      await wait(3250);
      expect(clock()).toMatch(/^Paused/);
    });

    it('runs the clock as soon as they fail, as a wait would not bring them', async () => {
      prefetch.mockRejectedValue(new Error('offline'));
      await play('standard', pictured);
      await wait(3250);
      expect(clock()).not.toMatch(/^Paused/);
    });
  });
});

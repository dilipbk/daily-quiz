import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen } from '@testing-library/react-native';
import { Profiler } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { ProgressSegments, TimerBar, TimerRing } from '.';
import '../../lib/i18n';
import { setFontScale } from '../../set-font-scale';

const screenReader = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled');

beforeEach(() => {
  setFontScale(1);
  jest.mocked(useReducedMotion).mockReturnValue(false);
  screenReader.mockResolvedValue(false);
});

function Ring({ ms, ...props }: { ms: number } & Partial<Parameters<typeof TimerRing>[0]>) {
  const remaining = useSharedValue(ms);
  return <TimerRing remaining={remaining} limitMs={20_000} {...props} />;
}
const value = () => screen.getByRole('timer').props.accessibilityValue as { text: string };

describe('TimerRing (A11Y-04, PLAY-03)', () => {
  it('shows and says the seconds left once the clock stops (§10.3)', async () => {
    await render(<Ring ms={20_000} stoppedMs={16_200} />);
    expect(screen.getByDisplayValue('17')).toBeTruthy();
    expect(value().text).toBe('17 seconds left');
  });

  it('is one timer named Timer, valued in words', async () => {
    await render(<Ring ms={12_000} />);
    expect(screen.getByRole('timer', { name: 'Timer' })).toBeTruthy();
    expect(value().text).toBe('12 seconds left');
  });

  it('rounds up, and says one second in the singular', async () => {
    await render(<Ring ms={500} />);
    expect(value().text).toBe('1 second left');
  });

  it('says the warning in the same words', async () => {
    await render(<Ring ms={4200} />);
    expect(value().text).toBe('5 seconds left');
  });

  it('says paused with the seconds left', async () => {
    await render(<Ring ms={9000} paused />);
    expect(value().text).toBe('Paused, 9 seconds left');
  });

  it('says time is up at 0', async () => {
    await render(<Ring ms={0} />);
    expect(value().text).toBe('Time’s up');
  });

  it('shows the player’s own limit as text and in the label when extended', async () => {
    await render(<Ring ms={30_000} limitMs={30_000} factor={1.5} />);
    expect(screen.getByText('×1.5')).toBeTruthy();
    expect(screen.getByLabelText('Timer. Extended time, 1.5 times as long')).toBeTruthy();
  });

  it('starts the value from the time left when a screen reader runs', async () => {
    screenReader.mockResolvedValue(true);
    await render(<Ring ms={12_000} />);
    expect(value().text).toBe('12 seconds left');
  });

  it('shows the seconds it says while a screen reader runs, so no render puts them back', async () => {
    screenReader.mockResolvedValue(true);
    const remaining = {
      value: 12_000,
      get: () => remaining.value,
      set: (ms: number) => (remaining.value = ms),
    };
    const ring = () => <TimerRing remaining={remaining as never} limitMs={20_000} />;
    await render(ring());
    expect(screen.getByDisplayValue('12')).toBeTruthy();
    remaining.set(8200);
    await screen.rerender(ring());
    expect(screen.getByDisplayValue('9')).toBeTruthy();
    expect(value().text).toBe('9 seconds left');
  });

  it('renders once while the time runs with no screen reader', async () => {
    const renders = jest.fn();
    let remaining!: ReturnType<typeof useSharedValue<number>>;
    function Probe() {
      remaining = useSharedValue(20_000);
      return (
        <Profiler id="ring" onRender={renders}>
          <TimerRing remaining={remaining} limitMs={20_000} />
        </Profiler>
      );
    }
    await render(<Probe />);
    renders.mockClear();
    await act(() => {
      for (const ms of [15_000, 9000, 4000, 0]) remaining.set(ms);
    });
    expect(renders).not.toHaveBeenCalled();
  });
});

describe('TimerBar (A11Y-04)', () => {
  it('is hidden from the screen reader: the ring is the one timer', async () => {
    function Bar() {
      return <TimerBar remaining={useSharedValue(10_000)} limitMs={20_000} />;
    }
    await render(<Bar />);
    expect(screen.queryByRole('timer')).toBeNull();
    expect(
      screen.getByTestId('timer-bar', { includeHiddenElements: true }).props
        .accessibilityElementsHidden,
    ).toBe(true);
    expect(
      screen.getByTestId('timer-bar', { includeHiddenElements: true }).props
        .importantForAccessibility,
    ).toBe('no-hide-descendants');
  });
});

describe('ProgressSegments (PLAY-03)', () => {
  const label = (marks: ('correct' | 'incorrect')[], total = 8) =>
    render(<ProgressSegments total={total} marks={marks} domain="science" />);

  it('is one image saying where the player is and how they did', async () => {
    await label(['correct', 'correct']);
    expect(
      screen.getByRole('image', { name: 'Question 3 of 8. 2 correct, 0 incorrect.' }),
    ).toBeTruthy();
  });

  it('counts the wrong ones', async () => {
    await label(['correct', 'incorrect']);
    expect(screen.getByLabelText('Question 3 of 8. 1 correct, 1 incorrect.')).toBeTruthy();
  });

  it('says answered at the end', async () => {
    await label(['correct', 'incorrect', 'correct', 'correct'], 4);
    expect(screen.getByLabelText('4 of 4 answered. 3 correct, 1 incorrect.')).toBeTruthy();
  });

  it('draws one segment per question in four shapes', async () => {
    await label(['correct', 'incorrect']);
    const shapes = screen.getAllByTestId(/^segment-/).map((s) => s.props.testID as string);
    expect(shapes).toEqual([
      'segment-correct',
      'segment-incorrect',
      'segment-current',
      ...Array<string>(5).fill('segment-upcoming'),
    ]);
  });
});

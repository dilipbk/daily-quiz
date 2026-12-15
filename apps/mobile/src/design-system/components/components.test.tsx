import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import {
  Button,
  ErrorState,
  OfflineBanner,
  Skeleton,
  Text,
  Toast,
  toastLifetime,
  useSlowLoad,
} from '.';
import '../../lib/i18n';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light' },
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
}));
const announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const styleOf = (element: { props: { style?: unknown } }) =>
  StyleSheet.flatten(element.props.style as object) as Record<string, unknown>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

describe('Text (A11Y-03)', () => {
  it('scales each variant by its own Dynamic Type style and never caps content', async () => {
    await render(<Text variant="display">Score</Text>);
    const text = screen.getByText('Score');
    expect(text.props.dynamicTypeRamp).toBe('largeTitle');
    expect(text.props.maxFontSizeMultiplier).toBeUndefined();
    expect(text.props.allowFontScaling).toBe(true);
  });

  it('caps chrome at 1.6 times and keeps the countdown fixed', async () => {
    await render(
      <>
        <Text chrome>Tab</Text>
        <Text variant="countdown">3</Text>
      </>,
    );
    expect(screen.getByText('Tab').props.maxFontSizeMultiplier).toBe(1.6);
    expect(screen.getByText('3').props.allowFontScaling).toBe(false);
  });

  it('swaps the font file for a weight the scale lacks', async () => {
    await render(
      <Text variant="caption" weight={700}>
        Label
      </Text>,
    );
    expect(styleOf(screen.getByText('Label')).fontFamily).toBe('Inter-Bold');
  });
});

describe('Button (A11Y-01, A11Y-07)', () => {
  it('is a button named by its words, with a tap haptic on the primary', async () => {
    const onPress = jest.fn();
    await render(<Button label="Play quiz" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Play quiz' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it('gives every other variant the selection haptic', async () => {
    await render(<Button variant="secondary" label="Close" onPress={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button'));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it('says it is busy while loading, keeps its place and ignores taps', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" loading onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Save', busy: true });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('reads the reason it is disabled as its hint, not as a second stop', async () => {
    const onPress = jest.fn();
    await render(
      <Button label="Start" disabled reason="Pick 1 more to start." onPress={onPress} />,
    );
    const button = screen.getByRole('button', { name: 'Start', disabled: true });
    expect(button.props.accessibilityHint).toBe('Pick 1 more to start.');
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('names an icon-only button by its action', async () => {
    await render(<Button iconOnly icon="share" label="Share result" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Share result' })).toBeOnTheScreen();
    expect(screen.queryByText('Share result')).toBeNull();
  });

  it.each([
    ['L', 56, undefined],
    ['M', 48, undefined],
    ['S', 36, { top: 6, bottom: 6 }],
  ] as const)('size %s is %d high and its target at least 48', async (size, height, hitSlop) => {
    await render(<Button size={size} label="Go to Today" onPress={jest.fn()} />);
    const button = screen.getByRole('button');
    expect(button.props.hitSlop).toEqual(hitSlop);
    expect(button.children[0]).toHaveStyle({ minHeight: height, minWidth: 48 });
  });

  it('does not sink under Reduce Motion: the veil alone shows the press (A11Y-04)', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await render(<Button label="Play quiz" preview="pressed" onPress={jest.fn()} />);
    expect(screen.getByRole('button').children[0]).toHaveStyle({ transform: [{ scale: 1 }] });
  });
});

describe('Button, icon only (DS-03 13.2)', () => {
  it('fires the selection haptic, not the primary tap', async () => {
    jest.mocked(Haptics.impactAsync).mockClear();
    await render(<Button label="Share result" icon="share" iconOnly onPress={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Share result' }));
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });
});

describe('Skeleton (DS-03 13.7)', () => {
  it('is one busy progress indicator, and announces the slow state once', async () => {
    const view = await render(<Skeleton shape="card" />);
    expect(screen.getByRole('progressbar', { name: 'Loading', busy: true })).toBeOnTheScreen();
    expect(announced).not.toHaveBeenCalled();

    await view.rerender(<Skeleton shape="card" slow="slow" onRetry={jest.fn()} />);
    await view.rerender(<Skeleton shape="card" slow="slow" onRetry={jest.fn()} />);
    expect(screen.getByRole('progressbar', { name: 'Still loading' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    expect(announced).toHaveBeenCalledTimes(1);
    expect(announced).toHaveBeenCalledWith('Still loading. Check your connection.');
  });

  it('stands still under Reduce Motion (A11Y-04)', async () => {
    const pulses = (view: { toJSON: () => unknown }) =>
      JSON.stringify(view.toJSON()).includes('animationName');
    const view = await render(<Skeleton shape="text" />);
    expect(pulses(view)).toBe(true);
    // Only the fills pulse: the high-contrast edge is on the block, which stays solid.
    expect(styleOf(screen.getByRole('progressbar')).animationName).toBeUndefined();
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await view.rerender(<Skeleton shape="text" />);
    expect(pulses(view)).toBe(false);
  });

  it('moves through its stages at 3, 6 and 10 s, and starts over with a new load', async () => {
    jest.useFakeTimers();
    const hook = await renderHook(({ loading }: { loading: boolean }) => useSlowLoad(loading), {
      initialProps: { loading: true },
    });
    const after = async (ms: number) => {
      await act(() => {
        jest.advanceTimersByTime(ms);
      });
      return hook.result.current;
    };
    expect(await after(2999)).toBe('none');
    expect(await after(1)).toBe('loading');
    expect(await after(3000)).toBe('slow');
    expect(await after(4000)).toBe('timedOut');
    await hook.rerender({ loading: false });
    expect(hook.result.current).toBe('none');
    jest.useRealTimers();
  });
});

describe('ErrorState (DS-03 13.9)', () => {
  it('announces its title, which is a heading, and offers Close only in a session', async () => {
    const onClose = jest.fn();
    await render(
      <ErrorState
        title="We couldn’t load today’s quiz"
        action={{ label: 'Try again', onPress: jest.fn() }}
        onClose={onClose}
      />,
    );
    expect(screen.getByRole('header')).toHaveTextContent('We couldn’t load today’s quiz');
    expect(announced).toHaveBeenCalledWith('We couldn’t load today’s quiz');
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Toast (DS-03 13.4)', () => {
  it('still leaves after 4 s when its screen re-renders with a new callback', async () => {
    jest.useFakeTimers();
    const onDismiss = jest.fn();
    const toast = () => (
      <Toast
        message="Link copied"
        icon="link"
        onDismiss={() => {
          onDismiss();
        }}
      />
    );
    const view = await render(toast());
    await act(() => {
      jest.advanceTimersByTime(3000);
    });
    await view.rerender(toast());
    await act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  const still = { screenReader: false, largeText: false };

  it('leaves after 4 s unless it is an error or its action needs more time', () => {
    expect(toastLifetime({ kind: 'plain', hasAction: false, ...still })).toBe(4000);
    expect(toastLifetime({ kind: 'plain', hasAction: true, ...still })).toBe(4000);
    expect(
      toastLifetime({ kind: 'plain', hasAction: false, screenReader: true, largeText: true }),
    ).toBe(4000);
    expect(
      toastLifetime({ kind: 'plain', hasAction: true, ...still, screenReader: true }),
    ).toBeNull();
    expect(toastLifetime({ kind: 'plain', hasAction: true, ...still, largeText: true })).toBeNull();
    expect(toastLifetime({ kind: 'error', hasAction: false, ...still })).toBeNull();
  });

  it('is announced, waits while a finger rests on it, then dismisses itself', async () => {
    jest.useFakeTimers();
    const onDismiss = jest.fn();
    await render(<Toast message="Link copied" icon="link" onDismiss={onDismiss} />);
    expect(announced).toHaveBeenCalledWith('Link copied');
    expect(screen.queryByRole('button')).toBeNull();

    // The event climbs to the bar, which holds the handler.
    const bar = screen.getByText('Link copied');
    await fireEvent(bar, 'touchStart');
    await act(() => {
      jest.advanceTimersByTime(10_000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    // A scroll or a system gesture that takes the touch over cancels it.
    await fireEvent(bar, 'touchCancel');
    await act(() => {
      jest.advanceTimersByTime(4000);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('stays when it is an error, with Dismiss beside its action', async () => {
    jest.useFakeTimers();
    const onDismiss = jest.fn();
    await render(
      <Toast
        kind="error"
        message="We couldn’t set your reminder."
        icon="alert"
        action={{ label: 'Try again', onPress: jest.fn() }}
        onDismiss={onDismiss}
      />,
    );
    await act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    // The board draws a cross, so the words have the bar's width.
    expect(screen.queryByText('Dismiss')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});

describe('OfflineBanner (DS-03 13.5)', () => {
  it('is one stop with the whole sentence, announced once when it appears', async () => {
    const detail = 'Your answers are saved on this device.';
    const view = await render(<OfflineBanner visible={false} detail={detail} />);
    expect(announced).not.toHaveBeenCalled();
    await view.rerender(<OfflineBanner visible detail={detail} />);
    await view.rerender(<OfflineBanner visible detail={detail} />);
    expect(screen.getByLabelText(`Offline. ${detail}`)).toBeOnTheScreen();
    expect(announced).toHaveBeenCalledTimes(1);
  });
});

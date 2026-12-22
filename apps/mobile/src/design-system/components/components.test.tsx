/// <reference types="node" />
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRef } from 'react';
import { AccessibilityInfo, StyleSheet, type HostInstance } from 'react-native';
import { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import {
  Button,
  ErrorState,
  OfflineBanner,
  Skeleton,
  Tappable,
  Text,
  Toast,
  toastLifetime,
  useSlowLoad,
} from '.';
import '../../lib/i18n';
import { setFontScale } from '../../set-font-scale';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light' },
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
}));
const announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const focusSent = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
const styleOf = (element: { props: { style?: unknown } }) =>
  StyleSheet.flatten(element.props.style as object) as Record<string, unknown>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useReducedMotion).mockReturnValue(false);
  setFontScale(1);
});
afterEach(() => {
  jest.useRealTimers();
});

const drawn = () => JSON.stringify(screen.toJSON());
const veils = () => drawn().split('"opacity":0.12').length - 1;
const wait = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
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

  it('asks only for font files the app bundles', async () => {
    await render(
      <Text variant="footnote" weight={600}>
        Label
      </Text>,
    );
    const { fontFamily } = styleOf(screen.getByText('Label'));
    expect(existsSync(join(__dirname, `../../../assets/fonts/${String(fontFamily)}.ttf`))).toBe(
      true,
    );
  });

  it('hands its ref the native text, which a screen reader can be sent to', async () => {
    const ref = createRef<HostInstance>();
    await render(<Text ref={ref}>Score</Text>);
    expect(ref.current).not.toBeNull();
  });

  it('keeps the type and colour of the text around it unless it sets its own', async () => {
    await render(
      <Text variant="title2" weight={600} color="red">
        Title <Text>plain</Text>
        <Text weight={700}>bold</Text>
        <Text variant="caption" color="blue">
          own
        </Text>
      </Text>,
    );
    const title = styleOf(screen.getByText(/Title/));
    const plain = styleOf(screen.getByText('plain'));
    expect(plain.color).toBeUndefined();
    expect(plain.fontSize).toBe(title.fontSize);
    expect(plain.fontFamily).toBe(title.fontFamily);
    expect(screen.getByText('plain').props.dynamicTypeRamp).toBe('title2');
    expect(styleOf(screen.getByText('bold'))).toMatchObject({
      fontSize: title.fontSize,
      fontFamily: expect.stringMatching(/-Bold$/),
    });
    expect(styleOf(screen.getByText('own'))).toMatchObject({ fontSize: 12, color: 'blue' });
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

  it('neither draws nor reads the reason once it is enabled', async () => {
    await render(<Button label="Start" reason="Pick 1 more to start." onPress={jest.fn()} />);
    expect(screen.getByRole('button').props.accessibilityHint).toBeUndefined();
    expect(screen.queryByText('Pick 1 more to start.', { includeHiddenElements: true })).toBeNull();
  });

  it('keeps the letters of a wrapped text button clear of its corners (A11Y-03)', async () => {
    await render(
      <Button variant="tertiary" align="start" label="Report a problem" onPress={jest.fn()} />,
    );
    expect(screen.getByRole('button').children[0]).toHaveStyle({ borderRadius: 24 });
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

  it.each([
    ['a tertiary', { variant: 'tertiary' }],
    ['an icon-only button', { iconOnly: true, icon: 'share' }],
  ] as const)('%s has a target of at least 48', async (_, props) => {
    await render(<Button label="Share result" onPress={jest.fn()} {...props} />);
    expect(screen.getByRole('button').children[0]).toHaveStyle({ minHeight: 48, minWidth: 48 });
  });

  it('turns its spinner, which only fades under Reduce Motion (A11Y-04)', async () => {
    const view = await render(<Button label="Save" loading onPress={jest.fn()} />);
    expect(drawn()).toMatch(/"animationName":{"from":{"transform":\[{"rotate"/);
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await view.unmount();
    await render(<Button label="Save" loading onPress={jest.fn()} />);
    expect(drawn()).toMatch(/"animationName":{"0%":{"opacity"/);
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

describe('Tappable (A11Y-01)', () => {
  it('sinks under a veil while a finger holds it, and comes back up', async () => {
    jest.useFakeTimers();
    await render(<Tappable label="Read more" ink="black" onPress={jest.fn()} />);
    const button = screen.getByRole('button');
    const touch = { nativeEvent: {}, persist: jest.fn(), currentTarget: { measure: jest.fn() } };
    await fireEvent(button, 'responderGrant', touch);
    await wait(200);
    expect(button.children[0]).toHaveStyle({ transform: [{ scale: 0.98 }] });
    expect(veils()).toBe(1);
    await fireEvent(button, 'responderRelease', touch);
    await wait(200);
    expect(button.children[0]).toHaveStyle({ transform: [{ scale: 1 }] });
    expect(veils()).toBe(0);
  });

  it('draws the focus ring only while it has focus', async () => {
    await render(<Tappable label="Read more" ink="black" onPress={jest.fn()} />);
    const button = screen.getByRole('button');
    const ring = { outlineWidth: 3, outlineOffset: 3 };
    await fireEvent(button, 'focus');
    expect(button.children[0]).toHaveStyle(ring);
    await fireEvent(button, 'blur');
    expect(button.children[0]).not.toHaveStyle(ring);
  });

  it('says whether it is expanded or selected', async () => {
    await render(
      <Tappable label="Read more" ink="black" expanded={false} selected onPress={jest.fn()} />,
    );
    expect(screen.getByRole('button', { expanded: false, selected: true })).toBeOnTheScreen();
  });
});

describe('Skeleton (DS-03 13.7)', () => {
  it.each(['card', 'rows', 'text'] as const)(
    'says "Loading…" under the first block of %s',
    async (shape) => {
      await render(<Skeleton shape={shape} slow="loading" />);
      const blocks = screen.getByRole('progressbar').children;
      expect(blocks[1]).toHaveTextContent('Loading…');
      expect(blocks.length).toBeGreaterThan(2);
    },
  );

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
    const pulses = () => drawn().includes('animationName');
    const view = await render(<Skeleton shape="text" />);
    expect(pulses()).toBe(true);
    // Only the fills pulse: the high-contrast edge is on the block, which stays solid.
    expect(styleOf(screen.getByRole('progressbar')).animationName).toBeUndefined();
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await view.unmount();
    await render(<Skeleton shape="text" />);
    expect(pulses()).toBe(false);
  });

  it('moves through its stages at 3, 6 and 10 s, and starts over with a new load', async () => {
    jest.useFakeTimers();
    const hook = await renderHook(
      ({ loading, attempt }: { loading: boolean; attempt: number }) =>
        useSlowLoad(loading, attempt),
      { initialProps: { loading: true, attempt: 0 } },
    );
    const after = async (ms: number) => {
      await wait(ms);
      return hook.result.current;
    };
    expect(await after(2999)).toBe('none');
    expect(await after(1)).toBe('loading');
    expect(await after(3000)).toBe('slow');
    expect(await after(4000)).toBe('timedOut');
    // Try again while the load still runs: the 10 s start over, at the end or midway.
    await hook.rerender({ loading: true, attempt: 1 });
    expect(hook.result.current).toBe('none');
    expect(await after(5000)).toBe('loading');
    await hook.rerender({ loading: true, attempt: 2 });
    expect(await after(5000)).toBe('loading');
    expect(await after(4999)).toBe('slow');
    expect(await after(1)).toBe('timedOut');
    await hook.rerender({ loading: false, attempt: 2 });
    expect(hook.result.current).toBe('none');
  });
});

describe('ErrorState (DS-03 13.9)', () => {
  const title = 'We couldn’t load today’s quiz';
  const action = { label: 'Try again', onPress: jest.fn() };

  it('sends the screen reader to its heading, which says title and line in one go', async () => {
    jest.useFakeTimers();
    const body = 'Check your connection and try again.';
    const view = await render(<ErrorState title={title} body={body} action={action} />);
    const heading = screen.getByRole('header', { name: `${title}. ${body}` });
    expect(heading).toHaveTextContent(title);
    await wait(1000);
    // A retry changes the button, not what went wrong, so focus stays where the player is.
    await view.rerender(
      <ErrorState title={title} body={body} action={{ ...action, loading: true }} />,
    );
    await wait(1000);
    expect(focusSent).toHaveBeenCalledTimes(1);
    expect(focusSent).toHaveBeenCalledWith(expect.anything(), 'focus');
    // Landing on the heading speaks it: an announcement as well would say it twice.
    expect(announced).not.toHaveBeenCalled();
  });

  it('offers Close only in a session', async () => {
    const onClose = jest.fn();
    const view = await render(<ErrorState title={title} action={action} />);
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    await view.rerender(<ErrorState title={title} action={action} onClose={onClose} />);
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
  });

  it('gives a new message its own 4 s', async () => {
    jest.useFakeTimers();
    const onDismiss = jest.fn();
    const view = await render(<Toast message="Link copied" icon="link" onDismiss={onDismiss} />);
    await wait(3500);
    await view.rerender(<Toast message="Answer reported" icon="check" onDismiss={onDismiss} />);
    await wait(3999);
    expect(onDismiss).not.toHaveBeenCalled();
    await wait(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a screen reader', true, 1],
    ['large text', false, 1.5],
  ])('keeps its action within reach for %s', async (_, screenReader, fontScale) => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValueOnce(screenReader);
    setFontScale(fontScale);
    const onDismiss = jest.fn();
    const undo = { label: 'Undo', onPress: jest.fn() };
    await render(<Toast message="Saved" icon="check" action={undo} onDismiss={onDismiss} />);
    await wait(60_000);
    expect(onDismiss).not.toHaveBeenCalled();
    for (const name of ['Undo', 'Dismiss']) {
      const target = screen.getByRole('button', { name }).children[0];
      expect(target).toHaveStyle({ minHeight: 48, minWidth: 48 });
    }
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

  it('sits above a floating tab bar, and near the edge on a screen without one (ADR 0137)', async () => {
    const toast = <Toast message="Saved" icon="check" onDismiss={() => undefined} />;
    const bottom = () => {
      const bar = screen.root;
      return bar && styleOf(bar)['bottom'];
    };
    const view = await render(toast);
    expect(bottom()).toBe(8);
    await view.rerender(<BottomTabBarHeightContext value={104}>{toast}</BottomTabBarHeightContext>);
    expect(bottom()).toBe(8 + 104);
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
  });
});

describe('OfflineBanner (DS-03 13.5)', () => {
  it('is one stop with the whole sentence, and leaves the announcement to the root', async () => {
    const detail = 'Your answers are saved on this device.';
    const view = await render(<OfflineBanner visible={false} detail={detail} />);
    expect(screen.queryByLabelText(/Offline/)).toBeNull();
    await view.rerender(<OfflineBanner visible detail={detail} />);
    expect(screen.getByLabelText(`Offline. ${detail}`)).toBeOnTheScreen();
    expect(announced).not.toHaveBeenCalled();
  });

  it('sets its opacity in every frame of its entry, so a lost first frame cannot hide it', async () => {
    await render(<OfflineBanner visible detail="Saved." />);
    const { frames } = screen.root?.props.entering as { frames: Record<string, object> };
    expect(Object.values(frames)).toEqual([
      expect.objectContaining({ opacity: 0 }),
      expect.objectContaining({ opacity: 1 }),
    ]);
  });
});

it.each([
  ['Toast', <Toast key="t" message="Saved" icon="check" onDismiss={jest.fn()} />, FadeInDown],
  ['OfflineBanner', <OfflineBanner key="o" visible detail="Saved." />, undefined],
] as const)(
  '%s enters with a fade alone under Reduce Motion only (A11Y-04)',
  async (_, part, moves) => {
    // Compared as booleans: a failed toBe would try to print the stand-in, which has no end.
    const entersWith = (builder: unknown) => screen.root?.props.entering === builder;
    const view = await render(part);
    expect(entersWith(FadeIn)).toBe(false);
    if (moves) expect(entersWith(moves)).toBe(true);
    await view.unmount();
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await render(part);
    expect(entersWith(FadeIn)).toBe(true);
  },
);

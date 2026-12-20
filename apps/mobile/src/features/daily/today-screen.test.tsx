import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { focusManager } from '@tanstack/react-query';
import { act, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';

// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import RootLayout, { unstable_settings } from '../../app/_layout';
import { router, Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import TodayLayout from '../../app/(tabs)/(today)/_layout';
import TodayRoute from '../../app/(tabs)/(today)/index';
import { setScenario } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { storage } from '../../lib/storage';
import { saveFinished } from '../session/finished';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

// The platform's own dialog, drawn here as plain buttons.
jest.mock('./goal-picker', () => {
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    GoalPicker: ({ visible, onPick }: import('./goal-tiers').GoalPickerProps) =>
      visible
        ? (['casual', 'regular', 'serious'] as const).map((tier) => (
            <Pressable
              key={tier}
              accessibilityRole="radio"
              onPress={() => {
                onPick(tier);
              }}
            >
              <Text>{tier}</Text>
            </Pressable>
          ))
        : null,
  };
});

let mockZone: string | undefined;
jest.mock('../../lib/local-day', () => {
  const actual = jest.requireActual<typeof import('../../lib/local-day')>('../../lib/local-day');
  return { ...actual, deviceZone: () => mockZone ?? actual.deviceZone() };
});

const announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const appListeners: ((state: AppStateStatus) => void)[] = [];
const appState = (state: AppStateStatus) =>
  act(() => {
    for (const listener of appListeners) listener(state);
  });

/** Today at a local time, with that date's daily finished in an earlier visit. */
async function openAt(time: Date, finished = true) {
  const date = time.toLocaleDateString('sv');
  if (finished)
    saveFinished(
      {
        sessionId: `session-${date}`,
        date,
        creditedDate: date,
        domain: 'geography',
        marks: [true, false, true],
        elapsedMs: 41_000,
      },
      time.getTime(),
    );
  await renderRouter(
    {
      _layout: { unstable_settings, default: () => <RootLayout /> },
      '(tabs)/_layout': () => <Slot />,
      '(tabs)/(today)/_layout': TodayLayout,
      '(tabs)/(today)/index': () => <TodayRoute />,
      dev: () => null,
    },
    { initialUrl: '/' },
  );
  // After the router's fake timers start, which set the clock to now.
  jest.setSystemTime(time);
  // A return to the app works the date out again.
  await act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await wait(20);
  await wait(20);
  // Setting the clock after the first render can turn the date once.
  announced.mockClear();
}

beforeEach(() => {
  jest.clearAllMocks();
  appListeners.length = 0;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appListeners.push(listener);
    return { remove: () => undefined };
  });
  storage.set('flagOverrides', JSON.stringify({ globalDaily: true }));
  setScenario('newPlayer');
});
afterEach(async () => {
  mockZone = undefined;
  await act(() => {
    focusManager.setFocused(undefined);
  });
  queryClient.clear();
  setScenario(undefined);
  storage.remove('flagOverrides');
});

describe('Today after the daily (DLY-04)', () => {
  it('heads the screen with the date (§9.1)', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByText('Friday, December 18')).toBeTruthy();
  });

  it('turns Done for today into the countdown once the player leaves for another app', async () => {
    const time = new Date(2026, 11, 18, 16, 17, 30);
    await openAt(time, false);
    await act(() => {
      saveFinished(
        {
          sessionId: 'session-2026-12-18',
          date: '2026-12-18',
          creditedDate: '2026-12-18',
          domain: 'geography',
          marks: [true, false, true],
          elapsedMs: 41_000,
        },
        time.getTime(),
      );
    });
    expect(screen.getByText('Done for today')).toBeTruthy();
    await appState('background');
    await appState('active');
    expect(screen.queryByText('Done for today')).toBeNull();
    expect(screen.getByText('7 hr, 42 min')).toBeTruthy();
  });

  it('opens on the countdown after a fresh start, read as one item', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.queryByText('Done for today')).toBeNull();
    expect(screen.getByText('7 hr, 42 min')).toBeTruthy();
    expect(screen.getByText('Today: 2 of 3 correct · 1 day in a row')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Next quiz in 7 hours, 42 minutes. Today: 2 of 3 correct. 1 day in a row.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: "See today's result" })).toBeTruthy();
  });

  it('counts down each minute, says less than a minute, then offers the new day at midnight', async () => {
    await openAt(new Date(2026, 11, 18, 23, 58, 30));
    expect(screen.getByText('1 min')).toBeTruthy();
    await wait(30_000);
    expect(screen.getByText('Less than 1 min')).toBeTruthy();
    expect(announced).not.toHaveBeenCalled();
    await wait(60_000);
    // The new date's session, then its set.
    await wait(20);
    await wait(20);
    expect(screen.queryByText('Less than 1 min')).toBeNull();
    expect(screen.getByRole('button', { name: "Play today's quiz" })).toBeTruthy();
    await wait(60_000);
    expect(announced.mock.calls).toEqual([["Today's quiz is ready."]]);
  });

  /** A touch event on Today: the fingers it changed, and every finger on the screen. */
  const fingers = (changed: number[], onScreen: number[]) => ({
    nativeEvent: {
      changedTouches: changed.map((identifier) => ({ identifier })),
      touches: onScreen.map((identifier) => ({ identifier })),
    },
  });

  it('keeps the card under a press held across midnight, then changes it (DLY-04)', async () => {
    await openAt(new Date(2026, 11, 18, 23, 59, 30));
    const seeResult = screen.getByRole('button', { name: "See today's result" });
    await fireEvent(seeResult, 'touchStart', fingers([1], [1]));
    await wait(60_000);
    await wait(20);
    // A second finger on Today after midnight, then the first lifts: the card stays.
    await fireEvent(seeResult, 'touchStart', fingers([2], [1, 2]));
    await fireEvent(seeResult, 'touchEnd', fingers([1], [2]));
    await wait(20);
    expect(screen.getByText('Less than 1 min')).toBeTruthy();
    expect(announced).not.toHaveBeenCalled();
    await fireEvent(seeResult, 'touchEnd', fingers([2], []));
    await wait(20);
    await wait(20);
    expect(screen.getByRole('button', { name: "Play today's quiz" })).toBeTruthy();
    expect(announced.mock.calls).toEqual([["Today's quiz is ready."]]);
  });

  it('lets go once its own touch ends, while a finger rests elsewhere on the screen (DLY-04)', async () => {
    await openAt(new Date(2026, 11, 18, 23, 59, 30));
    const seeResult = screen.getByRole('button', { name: "See today's result" });
    // Finger 2 rests on the tab bar, so Today never hears it.
    await fireEvent(seeResult, 'touchStart', fingers([1], [2, 1]));
    await wait(60_000);
    // A scroll that takes the touch cancels it.
    await fireEvent(seeResult, 'touchCancel', fingers([1], [2]));
    await wait(20);
    await wait(20);
    expect(screen.getByRole('button', { name: "Play today's quiz" })).toBeTruthy();
  });

  it('offline, shows the countdown, and leaves out the streak it cannot load', async () => {
    setScenario('offline');
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByText('7 hr, 42 min')).toBeTruthy();
    expect(screen.getByText('Today: 2 of 3 correct')).toBeTruthy();
    expect(screen.queryByLabelText(/^Streak/)).toBeNull();
  });

  it('offers the next daily when a flight east moves the date on', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    mockZone = 'Pacific/Kiritimati';
    await act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await wait(20);
    await wait(20);
    expect(screen.getByRole('button', { name: "Play today's quiz" })).toBeTruthy();
  });

  it('says nothing when a flight west moves the date back onto a finished daily', async () => {
    const time = new Date(2026, 11, 18, 0, 30);
    saveFinished(
      {
        sessionId: 'session-2026-12-17',
        date: '2026-12-17',
        creditedDate: '2026-12-17',
        domain: 'geography',
        marks: [true, true, true],
        elapsedMs: 41_000,
      },
      time.getTime(),
    );
    await openAt(time);
    mockZone = 'America/Los_Angeles';
    await act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await wait(20);
    expect(screen.getByText('Today: 3 of 3 correct · 1 day in a row')).toBeTruthy();
    expect(announced).not.toHaveBeenCalled();
  });

  it('says nothing when the date turns while another screen covers Today', async () => {
    await openAt(new Date(2026, 11, 18, 23, 59, 30));
    await act(() => {
      router.push('/dev');
    });
    await wait(60_000);
    await act(() => {
      router.back();
    });
    await wait(20);
    await wait(20);
    expect(screen.getByRole('button', { name: "Play today's quiz" })).toBeTruthy();
    expect(announced).not.toHaveBeenCalled();
  });
});

describe('the streak in the header (STK-02, DS-03 12.1)', () => {
  it('counts today once the daily is finished, and says it is played', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByRole('image', { name: 'Streak: 1 day. Played today.' })).toBeTruthy();
  });

  it('counts a daily finished past midnight on the day it was finished (STK-03)', async () => {
    const time = new Date(2026, 11, 18, 0, 5);
    saveFinished(
      {
        sessionId: 'session-2026-12-17',
        date: '2026-12-17',
        creditedDate: '2026-12-18',
        domain: 'geography',
        marks: [true, false, true],
        elapsedMs: 41_000,
      },
      time.getTime(),
    );
    await openAt(time, false);
    expect(screen.getByRole('image', { name: 'Streak: 1 day. Played today.' })).toBeTruthy();
  });

  it('says a frozen streak in words, before today is played', async () => {
    setScenario('frozenStreak');
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(
      screen.getByRole('image', { name: 'Streak: 12 days. Streak freeze used.' }),
    ).toBeTruthy();
    expect(screen.getByText('Frozen')).toBeTruthy();
  });
});

describe('the avatar in the header (PRF-05, §9.1 item 1)', () => {
  it("shows the player's initials as the way to Profile", async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByRole('button', { name: 'Profile' })).toBeTruthy();
    expect(screen.getByText('QF', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('the Daily 5 (D5-01, DS-04 boards 1 to 5)', () => {
  it('offers its five questions under More for today', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByRole('header', { name: 'More for today' })).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Play Daily 5. 5 questions picked for you, about 1 minute.',
      }),
    ).toBeTruthy();
  });

  it('says it is done once played, on any device (daily5Played)', async () => {
    setScenario('daily5Played');
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByLabelText('Daily 5. Done for today. 4 of 5 correct.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Play Daily 5/ })).toBeNull();
  });

  it('goes on without it when it cannot load', async () => {
    setScenario('serverErrors');
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.queryByText('Daily 5')).toBeNull();
  });
});

describe('the daily goal (XP-03, DS-04 board 6)', () => {
  it("shows today's XP against the goal, as the way to change it", async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(
      screen.getByRole('button', {
        name: 'Daily goal. 0 of 50 XP today. Opens the goal choices.',
      }),
    ).toBeTruthy();
  });

  it('applies a goal at once, and keeps it once the server has it', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    await fireEvent.press(screen.getByRole('button', { name: /^Daily goal/ }));
    await fireEvent.press(screen.getByRole('radio', { name: 'casual' }));
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('button', { name: /^Daily goal. 0 of 20 XP today/ })).toBeTruthy();
    await wait(20);
    expect(storage.getString('pendingDailyGoal')).toBeUndefined();
    expect(screen.getByRole('button', { name: /^Daily goal. 0 of 20 XP today/ })).toBeTruthy();
  });
});

describe('the username card (DS-04 1.3, ONB-07)', () => {
  it('waits for the first finished quiz', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.queryByText('You’re QuietFalcon42')).toBeNull();
  });

  it('offers the generated name, and Keep this name saves it for good', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByRole('header', { name: 'You’re QuietFalcon42' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep this name' }));
    await wait(1);
    expect(screen.queryByText('You’re QuietFalcon42')).toBeNull();
    await wait(20);
    await act(() => queryClient.invalidateQueries({ queryKey: ['profile'] }));
    await wait(20);
    expect(screen.queryByText('You’re QuietFalcon42')).toBeNull();
  });
});

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  completionFixture,
  globalDailySessionFixture,
  globalDailySetFixture,
  daily5SessionFixture,
  quizSessionFixture,
} from '@repo/contracts/fixtures';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, type AppStateStatus, Platform } from 'react-native';

// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import RootLayout, { unstable_settings } from '../../app/_layout';
import { router, Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import TodayLayout from '../../app/(tabs)/(today)/_layout';
import TodayRoute from '../../app/(tabs)/(today)/index';
import { endpoints } from '@repo/contracts';
import { api, setScenario } from '../../lib/api';
import { goalStore, progressStore, queryClient } from '../../lib/api/query-client';
import { storage } from '../../lib/storage';
import { keepSession, keepSet } from '../sync/kept';
import { keepRecord, type NewRecord } from '../sync/outbox';
import { progressQuery } from '../sync/progress';
import { saveProgress } from '../session/session-progress';
import { showToast } from '../shell';
import { setFontScale } from '../../set-font-scale';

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

/** A finished daily in the outbox, played as a player who isn't this test's: it is never sent. */
const keep = (
  daily: Pick<NewRecord, 'sessionId' | 'date' | 'creditedDate' | 'domain' | 'marks' | 'elapsedMs'>,
) =>
  keepRecord({
    ...daily,
    playerId: 'another-player',
    idempotencyKey: 'key',
    completion: completionFixture,
    xp: 24,
  });

/** Today at a local time, with that date's daily finished in an earlier visit. */
async function openAt(time: Date, finished = true) {
  const date = time.toLocaleDateString('sv');
  if (finished)
    keep({
      sessionId: `session-${date}`,
      date,
      creditedDate: date,
      domain: 'geography',
      marks: [true, false, true],
      elapsedMs: 41_000,
    });
  await renderRouter(
    {
      _layout: { unstable_settings, default: () => <RootLayout /> },
      '(tabs)/_layout': () => <Slot />,
      '(tabs)/(today)/_layout': TodayLayout,
      '(tabs)/(today)/index': () => <TodayRoute />,
      username: () => null,
      dev: () => null,
      '(tabs)/(compete)/compete': () => null,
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
  jest.restoreAllMocks();
  mockZone = undefined;
  showToast(undefined);
  await act(() => {
    focusManager.setFocused(undefined);
  });
  queryClient.clear();
  for (const key of progressStore.getAllKeys()) progressStore.remove(key);
  setScenario(undefined);
  storage.remove('flagOverrides');
});

describe('Today after the daily (DLY-04)', () => {
  it('orders its sections as §9.1 lists them', async () => {
    setScenario('challenges');
    setFontScale(1);
    leftQuiz('quiz-periodic-table', 1);
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    const order: string[] = [];
    const walk = (node: unknown) => {
      if (typeof node === 'string') order.push(node);
      if (Array.isArray(node)) node.forEach(walk);
      if (typeof node !== 'object' || node === null || !('props' in node)) return;
      const { props, children } = node as { props: Record<string, unknown>; children?: unknown };
      if (typeof props.accessibilityLabel === 'string') order.push(props.accessibilityLabel);
      walk(children);
    };
    walk(screen.toJSON());
    const at = (start: string) => order.findIndex((words) => words.startsWith(start));
    const sections = [
      'Friday, December 18',
      'Your turn',
      'Next quiz in',
      'You’re QuietFalcon42',
      'More for today',
      'Play Daily 5.',
      'Daily goal.',
      'Pick up where you left off',
    ].map(at);
    expect(sections).not.toContain(-1);
    expect(sections).toEqual([...sections].sort((a, b) => a - b));
  });

  it('heads the screen with the date (§9.1)', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByText('Friday, December 18')).toBeTruthy();
  });

  it('turns Done for today into the countdown once the player leaves for another app', async () => {
    const time = new Date(2026, 11, 18, 16, 17, 30);
    await openAt(time, false);
    await act(() => {
      keep({
        sessionId: 'session-2026-12-18',
        date: '2026-12-18',
        creditedDate: '2026-12-18',
        domain: 'geography',
        marks: [true, false, true],
        elapsedMs: 41_000,
      });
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

  it("on Android, the header's date holds with the card under a press across midnight (DLY-04, DS-13 §3)", async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await openAt(new Date(2026, 11, 18, 23, 59, 30));
    const seeResult = screen.getByRole('button', { name: "See today's result" });
    await fireEvent(seeResult, 'touchStart', fingers([1], [1]));
    await wait(60_000);
    await wait(20);
    expect(screen.getByText('Friday, December 18')).toBeTruthy();
    await fireEvent(seeResult, 'touchEnd', fingers([1], []));
    await wait(20);
    await wait(20);
    expect(screen.getByText('Saturday, December 19')).toBeTruthy();
  });

  it('offline, shows the countdown, and leaves out the streak it cannot load', async () => {
    setScenario('offline');
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByText('7 hr, 42 min')).toBeTruthy();
    expect(screen.getByText('Today: 2 of 3 correct')).toBeTruthy();
    expect(screen.queryByLabelText(/^Streak/)).toBeNull();
  });

  it('offline, opens a daily kept on the phone, even after an app update cleared the cache (OFF-01, 5.4)', async () => {
    const session = { ...globalDailySessionFixture, date: '2026-12-18' };
    setScenario('offline');
    keepSession(session);
    keepSet(session, globalDailySetFixture);
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByText("Play today's quiz")).toBeTruthy();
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
    keep({
      sessionId: 'session-2026-12-17',
      date: '2026-12-17',
      creditedDate: '2026-12-17',
      domain: 'geography',
      marks: [true, true, true],
      elapsedMs: 41_000,
    });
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
    keep({
      sessionId: 'session-2026-12-17',
      date: '2026-12-17',
      creditedDate: '2026-12-18',
      domain: 'geography',
      marks: [true, false, true],
      elapsedMs: 41_000,
    });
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

describe('Today while the daily loads (DS-04 5.1 to 5.3)', () => {
  const couldNot = 'We couldn’t load today’s quiz. Check your connection and try again.';

  it('stands in with blocks in Today’s shape, then says it is slow (5.1, 5.2)', async () => {
    setScenario('slowNetwork');
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeTruthy();
    expect(screen.queryByText('More for today')).toBeNull();
    await wait(3000);
    expect(screen.getByText('Loading…')).toBeTruthy();
    await wait(3000);
    expect(screen.getByText('Still loading. Check your connection.')).toBeTruthy();
    expect(announced).toHaveBeenCalledWith('Still loading. Check your connection.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('says so on the card when the daily can’t load, and Try again fetches it (5.3)', async () => {
    setScenario('serverErrors');
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByLabelText(`Today's quiz. ${couldNot}`)).toBeTruthy();
    expect(announced).not.toHaveBeenCalledWith(couldNot);
    setScenario('newPlayer');
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await wait(20);
    await wait(20);
    expect(screen.getByRole('button', { name: "Play today's quiz" })).toBeTruthy();
  });

  it('hands the skeleton over to the error at 10 seconds, and says it (5.2, 5.3)', async () => {
    const call = api.call.bind(api);
    const hanging = jest
      .spyOn(api, 'call')
      .mockImplementation((to, ...rest) =>
        to === endpoints.createSession ? new Promise(() => undefined) : call(to, ...rest),
      );
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    await wait(9900);
    expect(screen.getByRole('progressbar')).toBeTruthy();
    await wait(200);
    expect(screen.getByLabelText(`Today's quiz. ${couldNot}`)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    hanging.mockRestore();
  });
});

describe('the daily goal (XP-03, DS-04 board 6)', () => {
  it('says the goal is met once today’s XP passes it (goalMet)', async () => {
    setScenario('goalMet');
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(
      screen.getByRole('button', { name: 'Daily goal. Goal met. 60 XP today. Goal: 50 XP.' }),
    ).toBeTruthy();
  });

  it('starts again at midnight with Today left open, and counts what the new day earns offline', async () => {
    await openAt(new Date(2026, 11, 18, 23, 59, 30), false);
    const { queryKey } = progressQuery();
    await act(() => {
      onlineManager.setOnline(false);
      queryClient.setQueryData(queryKey, (progress) =>
        progress ? { ...progress, xp: { total: 18, today: 18 } } : progress,
      );
    });
    await wait(20);
    expect(screen.getByText('18 of 50 XP today')).toBeTruthy();
    await wait(60_000);
    expect(screen.getByText('0 of 50 XP today')).toBeTruthy();
    await act(() => {
      keep({
        sessionId: 'session-2026-12-19',
        date: '2026-12-19',
        creditedDate: '2026-12-19',
        domain: 'geography',
        marks: [true],
        elapsedMs: 41_000,
      });
    });
    expect(screen.getByText('24 of 50 XP today')).toBeTruthy();
    await act(() => {
      onlineManager.setOnline(true);
    });
  });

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
    expect(goalStore.getString('pendingDailyGoal')).toBeUndefined();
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

  it('brings the card back and says so when Keep this name fails', async () => {
    const call = api.call.bind(api);
    const refused = jest
      .spyOn(api, 'call')
      .mockImplementation((to, ...rest) =>
        to === endpoints.updateProfile ? Promise.reject(new Error('down')) : call(to, ...rest),
      );
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    await fireEvent.press(screen.getByRole('button', { name: 'Keep this name' }));
    await wait(20);
    expect(screen.getByRole('header', { name: 'You’re QuietFalcon42' })).toBeTruthy();
    expect(screen.getByText('We couldn’t save your username. Try again.')).toBeTruthy();
    refused.mockRestore();
  });

  it('opens the username screen from Change name (DS-05 board 11)', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    await fireEvent.press(screen.getByRole('button', { name: 'Change name' }));
    expect(screen).toHavePathname('/username');
  });
});

/** The daily of `time`'s date, left on its third question. */
/** A quiz session this device made, left after `answered` questions. */
const realDate = (daysAgo = 0) =>
  new Date(jest.getRealSystemTime() - daysAgo * 24 * 60 * 60 * 1000).toLocaleDateString('sv');
const leftQuiz = (
  quizId: string,
  answered: number,
  expiresAt = '2099-01-01T00:00:00.000Z',
  date = realDate(),
) => {
  const session = { ...quizSessionFixture, id: `session-quiz-${quizId}`, quizId, expiresAt };
  queryClient.setQueryData(['session', 'quiz', quizId], session);
  saveProgress({
    v: 1,
    sessionId: session.id,
    source: 'quiz',
    date,
    startedAt: Date.now(),
    timer: 'standard',
    index: answered,
    phase: 'presenting',
    answers: Array.from({ length: answered }, (_, index) => ({
      questionId: `q${String(index)}`,
      answer: null,
      elapsedMs: 1000,
      pausedMs: 0,
    })),
    openMs: 0,
    pausedMs: 0,
    savedAt: Date.now(),
  });
};

const leftOn = (time: Date, phase: 'presenting' | 'explaining' = 'presenting') => {
  const date = time.toLocaleDateString('sv');
  saveProgress({
    v: 1,
    sessionId: `session-${date}`,
    date,
    startedAt: time.getTime(),
    timer: 'standard',
    index: 2,
    phase,
    answers: [
      {
        questionId: globalDailySetFixture.questions[0]?.id ?? '',
        answer: { type: 'single_choice', response: { optionId: 'c' } },
        elapsedMs: 3000,
        pausedMs: 0,
      },
    ],
    openMs: 0,
    pausedMs: 0,
    savedAt: time.getTime(),
  });
};

describe('Today with the daily in progress (DLY-04, DS-04 board 2)', () => {
  it('offers Continue quiz, with the answers so far read as one item (2.1)', async () => {
    const time = new Date(2026, 11, 18, 9, 0);
    leftOn(time);
    await openAt(time, false);
    expect(
      screen.getByLabelText(
        /^In progress\. Question 3 of 8\. Open until midnight\. Your answers are saved\. 1 of 8 answered: 1 correct, 0 incorrect\.$/,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue quiz' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: "Play today's quiz" })).toBeNull();
  });

  it('closes it at midnight, with one toast and no other words (2.4)', async () => {
    const time = new Date(2026, 11, 18, 23, 59, 30);
    leftOn(time);
    await openAt(time, false);
    expect(screen.getByRole('button', { name: 'Continue quiz' })).toBeTruthy();
    await wait(60_000);
    await wait(20);
    await wait(20);
    expect(screen.getByText('Yesterday’s quiz closed at midnight.')).toBeTruthy();
    expect(screen.getByRole('button', { name: "Play today's quiz" })).toBeTruthy();
    expect(progressStore.getAllKeys()).toEqual([]);
    expect(announced.mock.calls).toEqual([['Yesterday’s quiz closed at midnight.']]);
  });

  it('says so on the next launch when the app was closed over midnight', async () => {
    leftOn(new Date(Date.now() - 24 * 60 * 60 * 1000));
    await openAt(new Date(), false);
    expect(screen.getByText('Yesterday’s quiz closed at midnight.')).toBeTruthy();
    expect(progressStore.getAllKeys()).toEqual([]);
  });

  it('drops an older daily without calling it yesterday’s', async () => {
    leftOn(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000));
    await openAt(new Date(), false);
    expect(screen.queryByText('Yesterday’s quiz closed at midnight.')).toBeNull();
    expect(progressStore.getAllKeys()).toEqual([]);
  });

  it('counts an answered question as done: the next one is the place', async () => {
    const time = new Date();
    leftOn(time, 'explaining');
    await openAt(time, false);
    expect(screen.getByLabelText(/^In progress\. Question 4 of 8\./)).toBeTruthy();
  });
});

describe('"Your turn" (CHL-03, DS-04 boards 1.1, 1.4, 4.1)', () => {
  // The challenges fixture's noon: Sam's ends in 2 days, Amira's tomorrow.
  const noon = new Date('2026-11-21T12:00:00Z');
  beforeEach(() => {
    mockZone = 'UTC';
    setScenario('challenges');
  });
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('lists each challenge waiting on the player, one button each, under the date (1.1)', async () => {
    setFontScale(1);
    await openAt(noon, false);
    expect(screen.getByRole('header', { name: 'Your turn' })).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Play Sam’s challenge. History, 5 questions, ends in 2 days.',
      }),
    ).toBeTruthy();
    expect(screen.getByText('Sam challenged you')).toBeTruthy();
    expect(screen.getByText('History · 5 questions · ends in 2 days')).toBeTruthy();
  });

  it('offers to continue one started on another device, with no count it doesn’t have', async () => {
    setFontScale(1);
    await openAt(noon, false);
    expect(screen.getByText('You’re playing Amira’s challenge')).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Continue Amira’s challenge. Geography, 8 questions, ends in 1 day.',
      }),
    ).toBeTruthy();
  });

  it('takes the answered count from the session saved on the device (ADR 0131 d3)', async () => {
    setFontScale(1);
    leftQuiz('quiz-world-capitals', 3);
    await openAt(noon, false);
    expect(
      screen.getByRole('button', {
        name: 'Continue Amira’s challenge. Geography, 3 of 8 answered, ends in 1 day.',
      }),
    ).toBeTruthy();
    // The challenge's session is the challenge's, not one to pick up below.
    expect(screen.queryByRole('header', { name: 'Pick up where you left off' })).toBeNull();
  });

  it('opens the Compete tab from a challenge until FE-17 plays it', async () => {
    setFontScale(1);
    await openAt(noon, false);
    await fireEvent.press(screen.getByRole('button', { name: /^Play Sam’s challenge\./ }));
    expect(screen).toHavePathname('/compete');
  });

  it('holds the primary once the daily is done: its words, then the button (4.1)', async () => {
    setFontScale(1);
    await openAt(noon);
    expect(
      screen.getByLabelText(
        'You’re playing Amira’s challenge. Geography, 8 questions, ends in 1 day.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue Amira’s challenge' })).toBeTruthy();
    // The next one stays a module card.
    expect(screen.getByRole('button', { name: /^Play Sam’s challenge\./ })).toBeTruthy();
  });

  it('closes to one line at the largest text, and a tap opens it (1.1d, 1.4a, ADR 0115)', async () => {
    setFontScale(2);
    await openAt(noon, false);
    const row = screen.getByRole('button', { name: 'Your turn. 2 challenges.' });
    expect(row.props.accessibilityState).toMatchObject({ expanded: false });
    expect(screen.queryByRole('button', { name: /^Play Sam’s challenge/ })).toBeNull();
    await fireEvent.press(row);
    expect(row.props.accessibilityState).toMatchObject({ expanded: true });
    expect(screen.getByRole('button', { name: /^Play Sam’s challenge/ })).toBeTruthy();
    await fireEvent.press(row);
    expect(screen.queryByRole('button', { name: /^Play Sam’s challenge/ })).toBeNull();
  });

  it('stays open at the largest text while it holds the primary (4.1d)', async () => {
    setFontScale(2);
    await openAt(noon);
    expect(screen.queryByRole('button', { name: /^Your turn\./ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue Amira’s challenge' })).toBeTruthy();
  });

  it('hides offline (5.4, DS-04 decision 10)', async () => {
    setFontScale(1);
    await openAt(noon, false);
    await act(() => {
      onlineManager.setOnline(false);
    });
    expect(screen.queryByText('Your turn')).toBeNull();
  });

  it('shows nothing when nothing waits (1.2)', async () => {
    setScenario('newPlayer');
    await openAt(noon, false);
    expect(screen.queryByText(/^Your turn/)).toBeNull();
  });
});

describe('"Pick up where you left off" (PLAY-07, DS-04 boards 2.2, 2.3)', () => {
  // Today's noon: Today's first render, on the real clock, drops progress of an earlier date.
  const time = new Date(new Date().setHours(12, 0, 0, 0));
  it('lists a quiz left midway, at its place, last on Today (2.2)', async () => {
    setFontScale(1);
    leftQuiz('quiz-periodic-table', 1);
    await openAt(time, false);
    expect(screen.getByRole('header', { name: 'Pick up where you left off' })).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Continue The periodic table in ten questions. Science, question 2 of 2.',
      }),
    ).toBeTruthy();
    expect(screen.getByText('Science · question 2 of 2')).toBeTruthy();
  });

  it('opens the session’s play route', async () => {
    setFontScale(1);
    leftQuiz('quiz-periodic-table', 1);
    await openAt(time, false);
    await fireEvent.press(screen.getByRole('button', { name: /^Continue The periodic table/ }));
    expect(screen).toHavePathname('/play/session-quiz-quiz-periodic-table');
  });

  it('moves a Daily 5 left midway here, off its card (§9.1 item 6)', async () => {
    setFontScale(1);
    const date = time.toLocaleDateString('sv');
    saveProgress({
      v: 1,
      sessionId: `session-daily5-${date}`,
      date,
      startedAt: time.getTime(),
      timer: 'standard',
      index: 1,
      phase: 'explaining',
      answers: [{ questionId: 'q0', answer: null, elapsedMs: 1000, pausedMs: 0 }],
      openMs: 0,
      pausedMs: 0,
      savedAt: time.getTime(),
    });
    await openAt(time, false);
    expect(
      screen.getByRole('button', { name: /^Continue Daily 5\. .*, question 3 of 5\.$/ }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Play Daily 5/ })).toBeNull();
  });

  it('keeps a quiz whose challenge is not started yet: only a started one has a session', async () => {
    setScenario('challenges');
    leftQuiz('quiz-famous-firsts', 1);
    await openAt(time, false);
    expect(screen.getByRole('header', { name: 'Pick up where you left off' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Continue .*, question 2 of 2\.$/ })).toBeTruthy();
  });

  it('names a quiz by its domain when its title can’t load, and keeps the primary (ADR 0132 d1)', async () => {
    setFontScale(1);
    setScenario('serverErrors');
    leftQuiz('quiz-periodic-table', 1);
    await openAt(time);
    expect(screen.getByRole('button', { name: 'Continue Science quiz' })).toBeTruthy();
  });

  it('stays offline, and holds the primary there (5.4)', async () => {
    setFontScale(1);
    leftQuiz('quiz-periodic-table', 1);
    await openAt(time);
    await act(() => {
      onlineManager.setOnline(false);
    });
    expect(
      screen.getByRole('button', { name: 'Continue The periodic table in ten questions' }),
    ).toBeTruthy();
    await act(() => {
      onlineManager.setOnline(true);
    });
  });

  it('keeps a quiz saved yesterday, past midnight, until its own expiresAt', async () => {
    leftQuiz('quiz-periodic-table', 1, undefined, realDate(1));
    await openAt(time, false);
    expect(screen.getByRole('header', { name: 'Pick up where you left off' })).toBeTruthy();
    expect(screen.queryByText('Yesterday’s quiz closed at midnight.')).toBeNull();
  });

  it('drops yesterday’s Daily 5 at midnight, with no toast: that is the Global Daily’s', async () => {
    const date = realDate(1);
    const sessionId = `session-daily5-${date}`;
    queryClient.setQueryData(['session', 'daily_5', date], {
      ...daily5SessionFixture,
      id: sessionId,
      date,
    });
    saveProgress({
      v: 1,
      sessionId,
      source: 'daily_5',
      date,
      startedAt: time.getTime(),
      timer: 'standard',
      index: 1,
      phase: 'presenting',
      answers: [{ questionId: 'q0', answer: null, elapsedMs: 1000, pausedMs: 0 }],
      openMs: 0,
      pausedMs: 0,
      savedAt: time.getTime(),
    });
    await openAt(time, false);
    expect(screen.queryByText('Pick up where you left off')).toBeNull();
    expect(screen.queryByText('Yesterday’s quiz closed at midnight.')).toBeNull();
    expect(progressStore.getAllKeys()).toEqual([]);
  });

  it('lets a session go once its expiresAt passes', async () => {
    leftQuiz('quiz-periodic-table', 1, '2026-12-01T00:00:00.000Z');
    await openAt(time, false);
    expect(screen.queryByText('Pick up where you left off')).toBeNull();
  });

  it('leaves the Global Daily to its own card', async () => {
    leftOn(time);
    await openAt(time, false);
    expect(screen.getByRole('button', { name: 'Continue quiz' })).toBeTruthy();
    expect(screen.queryByText('Pick up where you left off')).toBeNull();
  });

  it('holds the primary when the daily is done and no challenge waits', async () => {
    setFontScale(1);
    leftQuiz('quiz-periodic-table', 1);
    await openAt(time);
    expect(
      screen.getByRole('button', { name: 'Continue The periodic table in ten questions' }),
    ).toBeTruthy();
  });
});

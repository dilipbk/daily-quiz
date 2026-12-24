import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  completionFixture,
  daily5SessionFixture,
  globalDailySessionFixture,
  globalDailySetFixture,
  quizSessionFixture,
} from '@repo/contracts/fixtures';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';

// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import RootLayout, { unstable_settings } from '../../app/_layout';
import { router, Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import TodayLayout from '../../app/(tabs)/(today)/_layout';
import TodayRoute from '../../app/(tabs)/(today)/index';
import ExploreRoute from '../../app/(tabs)/(explore)/explore';
import ProfileRoute from '../../app/(tabs)/(profile)/profile';
import { type ChallengePage, endpoints } from '@repo/contracts';
import { api, setScenario } from '../../lib/api';
import { goalStore, progressStore, queryClient } from '../../lib/api/query-client';
import { storage } from '../../lib/storage';
import { keepSession, keepSet } from '../sync/kept';
import { keepRecord, type NewRecord, settle } from '../sync/outbox';
import { progressQuery } from '../sync/progress';
import { saveProgress } from '../session/session-progress';
import { enqueue } from '../sync';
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
const appState = async (state: AppStateStatus) => {
  // Long enough on Today to have read it.
  if (state === 'background') await wait(500);
  await act(() => {
    for (const listener of appListeners) listener(state);
  });
};

/** A finished daily in the outbox, played as a player who isn't this test's: it is never sent. */
const keep = (
  daily: Pick<
    NewRecord,
    'sessionId' | 'source' | 'date' | 'creditedDate' | 'domain' | 'marks' | 'elapsedMs'
  >,
) =>
  keepRecord({
    ...daily,
    playerId: 'another-player',
    idempotencyKey: 'key',
    completion: completionFixture,
    xp: 24,
  });

/**
 * Today, or `url`, at a local time, with that date's daily finished in an earlier visit: not sent
 * yet, or `synced`.
 */
async function openAt(time: Date, finished: boolean | 'synced' = true, url = '/') {
  const date = time.toLocaleDateString('sv');
  if (finished) {
    keep({
      sessionId: `session-${date}`,
      date,
      creditedDate: date,
      domain: 'geography',
      marks: [true, false, true],
      elapsedMs: 41_000,
    });
    // An answer this version can't read, so it brings no rank and no progress.
    if (finished === 'synced') settle(`session-${date}`, { result: {} as never }, 'key');
  }
  await renderRouter(
    {
      _layout: { unstable_settings, default: () => <RootLayout /> },
      '(tabs)/_layout': () => <Slot />,
      '(tabs)/(today)/_layout': TodayLayout,
      '(tabs)/(today)/index': () => <TodayRoute />,
      username: () => null,
      dev: () => null,
      '(tabs)/(compete)/compete': () => null,
      '(tabs)/(explore)/explore': () => <ExploreRoute />,
      '(tabs)/(profile)/profile': () => <ProfileRoute />,
      'play/[sessionId]': () => null,
    },
    { initialUrl: url },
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
  setFontScale(1);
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
  onlineManager.setOnline(true);
  jest.restoreAllMocks();
  mockZone = undefined;
  showToast(undefined);
  await act(() => {
    focusManager.setFocused(undefined);
  });
  await act(() => {
    queryClient.clear();
    for (const key of progressStore.getAllKeys()) progressStore.remove(key);
    setScenario(undefined);
  });
  storage.remove('flagOverrides');
});
describe('Today after the eight (DLY-04)', () => {
  it('turns the score into the countdown once the player leaves for another app', async () => {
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
      settle('session-2026-12-18', { result: {} as never }, 'key');
    });
    expect(screen.getByText('2 of 3')).toBeTruthy();
    await appState('background');
    await appState('active');
    expect(screen.queryByText('2 of 3')).toBeNull();
    expect(screen.getByText('Next eight in 7 hr, 42 min')).toBeTruthy();
  });

  it('opens on the countdown after a fresh start, read as one item', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30), 'synced');
    expect(screen.queryByText('2 of 3')).toBeNull();
    expect(screen.getByText('Next eight in 7 hr, 42 min')).toBeTruthy();
    expect(screen.getByLabelText('Next eight in 7 hours, 42 minutes')).toBeTruthy();
    expect(screen.getByRole('button', { name: '2 of 3 today. See your answers' })).toBeTruthy();
  });

  it('counts down each minute, says less than a minute, then offers the new day at midnight', async () => {
    await openAt(new Date(2026, 11, 18, 23, 58, 30), 'synced');
    expect(screen.getByText('Next eight in 1 min')).toBeTruthy();
    await wait(30_000);
    expect(screen.getByText('Next eight in less than 1 min')).toBeTruthy();
    expect(announced).not.toHaveBeenCalled();
    await wait(60_000);
    // The new date's session, then its set.
    await wait(20);
    await wait(20);
    expect(screen.queryByText('Next eight in less than 1 min')).toBeNull();
    expect(screen.getByRole('button', { name: /^Play (today’s|your first) eight$/ })).toBeTruthy();
    await wait(60_000);
    expect(announced.mock.calls).toEqual([['Today’s eight is ready']]);
  });

  /** A touch event on Today: the fingers it changed, and every finger on the screen. */
  const fingers = (changed: number[], onScreen: number[]) => ({
    nativeEvent: {
      changedTouches: changed.map((identifier) => ({ identifier })),
      touches: onScreen.map((identifier) => ({ identifier })),
    },
  });

  it('keeps the words under a press held across midnight, then changes it (DLY-04)', async () => {
    await openAt(new Date(2026, 11, 18, 23, 59, 30), 'synced');
    const seeResult = screen.getByRole('button', { name: '2 of 3 today. See your answers' });
    await fireEvent(seeResult, 'touchStart', fingers([1], [1]));
    await wait(60_000);
    await wait(20);
    // A second finger on Today after midnight, then the first lifts: the card stays.
    await fireEvent(seeResult, 'touchStart', fingers([2], [1, 2]));
    await fireEvent(seeResult, 'touchEnd', fingers([1], [2]));
    await wait(20);
    expect(screen.getByText('Next eight in less than 1 min')).toBeTruthy();
    expect(announced).not.toHaveBeenCalled();
    await fireEvent(seeResult, 'touchEnd', fingers([2], []));
    await wait(20);
    await wait(20);
    expect(screen.getByRole('button', { name: /^Play (today’s|your first) eight$/ })).toBeTruthy();
    expect(announced.mock.calls).toEqual([['Today’s eight is ready']]);
  });

  it('lets go once its own touch ends, while a finger rests elsewhere on the screen (DLY-04)', async () => {
    await openAt(new Date(2026, 11, 18, 23, 59, 30));
    const seeResult = screen.getByRole('button', { name: '2 of 3 today. See your answers' });
    // Finger 2 rests on the tab bar, so Today never hears it.
    await fireEvent(seeResult, 'touchStart', fingers([1], [2, 1]));
    await wait(60_000);
    // A scroll that takes the touch cancels it.
    await fireEvent(seeResult, 'touchCancel', fingers([1], [2]));
    await wait(20);
    await wait(20);
    expect(screen.getByRole('button', { name: /^Play (today’s|your first) eight$/ })).toBeTruthy();
  });

  it('offline, shows the countdown, and leaves out the streak it cannot load', async () => {
    setScenario('offline');
    await openAt(new Date(2026, 11, 18, 16, 17, 30), 'synced');
    expect(screen.getByText('Next eight in 7 hr, 42 min')).toBeTruthy();
    expect(screen.queryByLabelText(/^Streak/)).toBeNull();
  });

  it('offline, opens a daily kept on the phone, even after an app update cleared the cache (OFF-01, 5.4)', async () => {
    const session = { ...globalDailySessionFixture, date: '2026-12-18' };
    setScenario('offline');
    keepSession(session);
    keepSet(session, globalDailySetFixture);
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByText(/^Play (today’s|your first) eight$/)).toBeTruthy();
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
    expect(screen.getByRole('button', { name: /^Play (today’s|your first) eight$/ })).toBeTruthy();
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
    expect(screen.getByText('3 of 3 today')).toBeTruthy();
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
    expect(screen.getByRole('button', { name: /^Play (today’s|your first) eight$/ })).toBeTruthy();
    expect(announced).not.toHaveBeenCalled();
  });
});

describe('a result on its way (RES-05, OFF-03, OFF-06)', () => {
  const line = {
    offline: 'Saved on this phone. Your rank comes when you’re online',
    failed: 'Your result hasn’t synced yet',
    rank: 'Better than 71% of players today',
  };
  const tryNow = 'Try now, send your result again';
  const queued = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
  /** What was said, the way back's own words included. */
  const said = () => queued.mock.calls.map(([message]) => message);
  /** A daily finished now, as this player: the outbox sends it. */
  const finishNow = (sessionId: string, source: 'global_daily' | 'daily_5') =>
    act(() => {
      enqueue({
        sessionId,
        source,
        date: '2026-12-18',
        creditedDate: '2026-12-18',
        completion: {
          ...completionFixture,
          completedAt: morning.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        domain: 'geography',
        marks: [true, false, true],
        elapsedMs: 41_000,
        xp: 24,
      });
    });
  const finishEight = () => finishNow('session-2026-12-18', 'global_daily');

  it('is saved while offline, then has its rank, each said once', async () => {
    setScenario('regular');
    await openAt(morning, false);
    await act(() => {
      onlineManager.setOnline(false);
    });
    await finishEight();
    await wait(300);
    expect(screen.getByText(line.offline)).toBeTruthy();
    expect(said()).toEqual([`2 of 3. ${line.offline}. 24 XP today.`]);
    // Later that day, still offline.
    await appState('background');
    await appState('active');
    expect(screen.getByText(line.offline)).toBeTruthy();

    await act(() => {
      onlineManager.setOnline(true);
    });
    await wait(50);
    expect(screen.getByText(line.rank)).toBeTruthy();
    expect(button('2 of 3 today. See your answers')).toBeTruthy();
    expect(said().slice(1)).toEqual([line.rank]);
    await appState('background');
    await appState('active');
    expect(screen.queryByText(line.rank)).toBeNull();
    expect(said()).toHaveLength(2);
  });

  it('offers Try now after three failed sends, which keeps to Retry-After', async () => {
    setScenario('resultNotSent');
    await openAt(morning, false);
    jest.spyOn(Math, 'random').mockReturnValue(1);
    const calls = jest.spyOn(api, 'call');
    const sends = () => calls.mock.calls.filter(([to]) => to === endpoints.completeSession).length;
    await finishEight();
    await wait(4000 + 6000 + 1500);
    expect(sends()).toBe(3);
    expect(screen.getByText(line.failed)).toBeTruthy();
    expect(said().at(-1)).toBe(line.failed);

    // The server answers with a Retry-After of 20 s.
    await fireEvent.press(button(tryNow));
    expect(button(tryNow)).toBeBusy();
    await wait(1500);
    expect(sends()).toBe(4);
    expect(button(tryNow)).not.toBeBusy();
    await fireEvent.press(button(tryNow));
    expect(button(tryNow)).toBeBusy();
    await wait(19_000);
    expect(sends()).toBe(4);
    await wait(1000);
    expect(sends()).toBe(5);
    await wait(1500);
    expect(screen.getByText(line.rank)).toBeTruthy();
    expect(screen.queryByRole('button', { name: tryNow })).toBeNull();
    expect(said().filter((words) => words === line.failed)).toHaveLength(1);
    expect(said().filter((words) => words === line.rank)).toHaveLength(1);
  });

  it('says that the server corrected the streak, until the player leaves (STK-02)', async () => {
    setScenario('streakCorrected');
    await openAt(morning, false);
    await finishEight();
    await wait(300);
    expect(button('Streak: 13 days. Played today.')).toBeTruthy();
    await wait(1500);
    const news = 'Your streak is 11 days. It was updated when your last result synced';
    expect(screen.getByText(news)).toBeTruthy();
    expect(button('Streak: 11 days. Played today.')).toBeTruthy();
    expect(said().slice(1)).toEqual([news]);
    await appState('background');
    await appState('active');
    expect(screen.queryByText(news)).toBeNull();
    // The rank it hid comes next.
    expect(screen.getByText(line.rank)).toBeTruthy();
    expect(said().slice(1)).toEqual([news, line.rank]);
  });

  describe('a friend’s challenge result that syncs late (ADR 0137 decision 8)', () => {
    const waits = 'Who won shows when your result syncs';
    const result = 'Maya won. 640 points to 590.';
    const news = 'Your streak is 11 days. It was updated when your last result synced';
    /** The Daily 5 finished now: with it, the fake server takes the challenge's result too. */
    const finishDaily5 = () => finishNow('session-daily5-2026-12-18', 'daily_5');
    const shown = () => screen.queryByText('Maya won') !== null;

    it('shows at once with Today open, then the corrected streak, each said once', async () => {
      setScenario('challengeLate');
      await openAt(morning, false);
      expect(screen.getByText('Eight for Friday')).toBeTruthy();
      expect(screen.getByText(waits)).toBeTruthy();
      await finishDaily5();
      await wait(300);
      queued.mockClear();
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear();
      await wait(1500);
      expect(shown()).toBe(true);
      expect(screen.getByText('640 points to 590. Today’s eight is next')).toBeTruthy();
      expect(said()).toEqual([result]);
      expect(focus).not.toHaveBeenCalled();

      await appState('background');
      await appState('active');
      expect(shown()).toBe(false);
      expect(screen.getByText('Eight for Friday')).toBeTruthy();
      expect(screen.getByText(news)).toBeTruthy();
      expect(said()).toEqual([result, news]);
      await appState('background');
      await appState('active');
      expect(screen.getByText('Today’s eight is next, if you want it')).toBeTruthy();
      expect(said()).toHaveLength(2);
    });

    it('keeps the streak’s line when the app comes back straight onto another screen', async () => {
      setScenario('challengeLate');
      await openAt(morning, false);
      await finishDaily5();
      await wait(1800);
      expect(shown()).toBe(true);
      await appState('background');
      await appState('active');
      await act(() => {
        router.navigate('/dev');
      });
      await wait(300);
      await act(() => {
        router.back();
      });
      await wait(300);
      expect(screen.getByText(news)).toBeTruthy();
    });

    it('waits for the next visit when Today isn’t open', async () => {
      setScenario('challengeLate');
      await openAt(morning, false);
      await finishDaily5();
      await act(() => {
        router.navigate('/dev');
      });
      queued.mockClear();
      await wait(2000);
      expect(said()).toEqual([]);
      await act(() => {
        router.back();
      });
      await wait(300);
      expect(shown()).toBe(true);
      expect(said()).toEqual([result]);
    });

    it('waits until Today has loaded, also when the player leaves in between', async () => {
      setScenario('challengeLate');
      const call = api.call.bind(api);
      let load: () => void = () => undefined;
      const loading = new Promise<void>((resolve) => (load = resolve));
      jest.spyOn(api, 'call').mockImplementation(async (...args: Parameters<typeof call>) => {
        const [to, input] = args as [unknown, { body?: { source?: string } }];
        if (to === endpoints.createSession && input.body?.source === 'global_daily') await loading;
        return call(...args);
      });
      await openAt(morning, false);
      await finishDaily5();
      await wait(3000);
      expect(shown()).toBe(false);
      await appState('background');
      await appState('active');
      queued.mockClear();
      await act(() => {
        load();
      });
      await wait(50);
      expect(shown()).toBe(true);
      expect(said()).toEqual([result]);
    });

    it('is not shown again after a restart', async () => {
      setScenario('challengeLate');
      await openAt(morning, false);
      await finishDaily5();
      await wait(2000);
      expect(shown()).toBe(true);
      await screen.unmount();
      await openAt(morning, false);
      await wait(300);
      expect(shown()).toBe(false);
      expect(screen.queryByText(waits)).toBeNull();
    });
  });

  it('says nothing again after a restart (OFF-03)', async () => {
    setScenario('regular');
    await openAt(morning, false);
    await finishEight();
    await wait(300);
    await screen.unmount();
    queued.mockClear();
    await openAt(morning, false);
    await wait(300);
    expect(screen.getByText(/^Next eight in/)).toBeTruthy();
    expect(said()).toEqual([]);
  });
});

describe('Today while the eight loads (DS-04 5.1 to 5.3)', () => {
  const failed = 'Today didn’t load. Something went wrong on our side';

  it('says how the load goes, and offers Try again at 6 seconds', async () => {
    setScenario('slowNetwork');
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByText('Octo is fetching your questions')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Getting today’s eight' })).toBeDisabled();
    await wait(3000);
    expect(screen.getByText('Loading…')).toBeTruthy();
    await wait(3000);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect(announced.mock.calls).toEqual([
      ['Loading…'],
      ['Still loading. You can wait or try again'],
    ]);
  });

  it('says that today didn’t load, and Try again fetches it', async () => {
    setScenario('serverErrors');
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByText('Today didn’t load')).toBeTruthy();
    expect(screen.getByLabelText('Octo looks sorry, with empty arms.')).toBeTruthy();
    setScenario('newPlayer');
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await wait(20);
    await wait(20);
    expect(screen.getByRole('button', { name: /^Play (today’s|your first) eight$/ })).toBeTruthy();
  });

  it('gives up at 10 seconds, and says it', async () => {
    const call = api.call.bind(api);
    const hanging = jest
      .spyOn(api, 'call')
      .mockImplementation((to, ...rest) =>
        to === endpoints.createSession ? new Promise(() => undefined) : call(to, ...rest),
      );
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    await wait(9900);
    expect(screen.queryByText('Today didn’t load')).toBeNull();
    await wait(200);
    expect(screen.getByText('Today didn’t load')).toBeTruthy();
    expect(announced).toHaveBeenLastCalledWith(failed);
    hanging.mockRestore();
  });

  it('says how to get the eight when offline with nothing kept', async () => {
    await act(() => {
      onlineManager.setOnline(false);
    });
    await openAt(new Date(2026, 11, 18, 16, 17, 30), false);
    expect(screen.getByText('Connect to get today’s eight')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    await act(() => {
      onlineManager.setOnline(true);
    });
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
    expect(screen.getByText('18 XP')).toBeTruthy();
    await wait(60_000);
    expect(screen.getByText('0 XP')).toBeTruthy();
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
    expect(screen.getByText('24 XP')).toBeTruthy();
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
    answers: globalDailySetFixture.questions
      .slice(0, phase === 'explaining' ? 3 : 2)
      .map(({ id }, index) => ({
        questionId: id,
        answer: index === 0 ? { type: 'single_choice', response: { optionId: 'c' } } : null,
        elapsedMs: 3000,
        pausedMs: 0,
      })),
    openMs: 0,
    pausedMs: 0,
    savedAt: time.getTime(),
  });
};

describe('Today with the daily in progress (DLY-04, DS-04 board 2)', () => {
  it('offers Continue, with the answers so far in Octo’s arms', async () => {
    const time = new Date(2026, 11, 18, 9, 0);
    leftOn(time);
    await openAt(time, false);
    expect(screen.getByText('Six to go')).toBeTruthy();
    expect(
      screen.getByLabelText(
        /^Octo holds today’s eight\. Question 1 right, 2 wrong\. Still to play: /,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue at question 3' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Play (today’s|your first) eight$/ })).toBeNull();
  });

  it('closes it at midnight, with one toast and no other words (2.4)', async () => {
    const time = new Date(2026, 11, 18, 23, 59, 30);
    leftOn(time);
    await openAt(time, false);
    expect(screen.getByRole('button', { name: /^Continue at question/ })).toBeTruthy();
    await wait(60_000);
    await wait(20);
    await wait(20);
    expect(screen.getByText('Yesterday’s quiz closed at midnight.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Play (today’s|your first) eight$/ })).toBeTruthy();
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
    expect(screen.getByRole('button', { name: 'Continue at question 4' })).toBeTruthy();
  });
});

describe('the top of Today (ADR 0137 decision 6)', () => {
  it('counts today in the streak once the eight is finished, and says it is played', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByRole('button', { name: 'Streak: 1 day. Played today.' })).toBeTruthy();
  });

  it('counts an eight finished past midnight on the day it was finished (STK-03)', async () => {
    keep({
      sessionId: 'session-2026-12-17',
      date: '2026-12-17',
      creditedDate: '2026-12-18',
      domain: 'geography',
      marks: [true],
      elapsedMs: 41_000,
    });
    await openAt(new Date(2026, 11, 18, 0, 30), false);
    expect(screen.getByRole('button', { name: /^Streak: .* Played today\.$/ })).toBeTruthy();
  });
});

describe('Play after the eight (ADR 0137 decision 2)', () => {
  it('offers a friend’s challenge first, and opens Compete until FE-17 plays it', async () => {
    setScenario('challenges');
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    await fireEvent.press(screen.getByRole('button', { name: /^(Play|Finish) .*’s challenge$/ }));
    expect(screen).toHavePathname('/compete');
  });

  it('offers the Daily 5 when no challenge waits', async () => {
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByRole('button', { name: 'Play Daily 5' })).toBeTruthy();
  });

  it('offers nothing with everything played while Explore is off', async () => {
    setScenario('daily5Played');
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.queryByRole('button', { name: /^(Play|Find)/ })).toBeNull();
  });

  it('goes on without a part that cannot load (ADR 0132)', async () => {
    setScenario('serverErrors');
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByText('2 of 3 today')).toBeTruthy();
  });
});

const evening = new Date(2026, 11, 18, 19, 0);
const morning = new Date(2026, 11, 18, 9, 0);
const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('the seabed (ADR 0137 decision 3)', () => {
  it('has the Daily 5 and a friend’s challenge before the eight', async () => {
    setScenario('regular');
    await openAt(morning, false);
    expect(button('Play today’s eight')).toBeTruthy();
    expect(button('Play Daily 5, picked for you')).toBeTruthy();
    await fireEvent.press(button(/^Beat Maya’s 640 points/));
    expect(screen).toHavePathname('/compete');
  });

  it('is empty on the first day, before the eight (ADR 0136)', async () => {
    await openAt(morning, false);
    expect(button('Play your first eight')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Daily 5|Beat|Challenge/ })).toBeNull();
  });

  it('hides a friend’s challenge offline, and keeps the rest', async () => {
    setScenario('regular');
    await openAt(morning, false);
    await act(() => {
      onlineManager.setOnline(false);
    });
    expect(screen.queryByRole('button', { name: /^Beat/ })).toBeNull();
    expect(button('Play Daily 5, picked for you')).toBeTruthy();
    await act(() => {
      onlineManager.setOnline(true);
    });
  });

  it('hides a challenge once its time is up', async () => {
    setScenario('regular');
    await openAt(morning, false);
    jest.setSystemTime(new Date(2026, 11, 25, 9, 0));
    await wait(60_000);
    expect(screen.queryByRole('button', { name: /^Beat/ })).toBeNull();
  });

  it('has the challenge to send and the score to share once all is played', async () => {
    setScenario('dayDone');
    await openAt(evening, false);
    expect(screen.getByText('That’s today done')).toBeTruthy();
    expect(screen.getByLabelText(/^Octo sleeps/)).toBeTruthy();
    expect(button('Challenge a friend with today’s eight')).toBeTruthy();
    expect(button(/^Share your score, \d of 8$/)).toBeTruthy();
  });

  it.each([
    [5.5, 'Ends in 5 hr', 'Ends in 5 hours'],
    [0.5, 'Ends in 30 min', 'Ends in 30 minutes'],
  ])('says when a challenge ends in %s hours', async (hours, shown, spoken) => {
    setScenario('regular');
    const call = api.call.bind(api);
    jest.spyOn(api, 'call').mockImplementation(async (...args: Parameters<typeof call>) => {
      const answer: unknown = await call(...args);
      if ((args[0] as unknown) !== endpoints.listChallenges) return answer;
      const page = answer as ChallengePage;
      const expiresAt = new Date(morning.getTime() + hours * 3_600_000).toISOString();
      return { ...page, items: page.items.map((item) => ({ ...item, expiresAt })) };
    });
    await openAt(morning, false);
    expect(screen.getByText(shown)).toBeTruthy();
    expect(button(new RegExp(`^Beat Maya’s 640 points.*${spoken}$`))).toBeTruthy();
  });

  it('is there at the largest text too (A11Y-03)', async () => {
    setFontScale(3.1);
    setScenario('regular');
    await openAt(morning, false);
    expect(button('Play Daily 5, picked for you')).toBeTruthy();
    expect(button(/^Beat Maya’s 640 points/)).toBeTruthy();
  });
});

describe('a Returning player (ADR 0136)', () => {
  it('warms up with the Daily 5, with the eight on the seabed and the best streak on top', async () => {
    setScenario('returning');
    await openAt(morning, false);
    expect(screen.getByText('There you are')).toBeTruthy();
    expect(button('Play Daily 5')).toBeTruthy();
    expect(button('Play today’s eight, same for everyone')).toBeTruthy();
    expect(button(/^Best streak: \d+ days\.$/)).toBeTruthy();
    expect(screen.getByLabelText('Octo wakes up, holding your Daily 5.')).toBeTruthy();
  });
});

describe('back from a friend’s challenge (ADR 0137 decision 8, DS-14)', () => {
  it.each([
    ['challengeWon', 'You beat Maya', '790 points to 640'],
    ['challengeLost', 'Maya won', '640 points to 590'],
    ['challengeDrawn', 'A draw with Maya', '640 points each'],
  ] as const)('%s: says who won, until the player leaves', async (scenario, headline, points) => {
    setScenario(scenario);
    await openAt(evening, false);
    expect(screen.getByText(headline)).toBeTruthy();
    expect(screen.getByText(`${points}. Your Daily 5 is next`)).toBeTruthy();
    await appState('background');
    await appState('active');
    expect(screen.queryByText(headline)).toBeNull();
    expect(button(/^\d of 8 today\. See your answers$/)).toBeTruthy();
  });

  it('opens the comparison: Compete until FE-17 shows it', async () => {
    setScenario('challengeWon');
    await openAt(evening, false);
    await fireEvent.press(button('You beat Maya. See how you both did'));
    expect(screen).toHavePathname('/compete');
  });
});

describe('the streak’s states (STK-04, ADR 0137 decisions 9 and 12)', () => {
  it('is at risk from 6 PM only', async () => {
    setScenario('regular');
    await openAt(new Date(2026, 11, 18, 17, 59, 30), false);
    expect(screen.queryByText('At risk')).toBeNull();
    await wait(60_000);
    expect(screen.getByText('At risk')).toBeTruthy();
    expect(screen.getByText('Play before midnight to make it 13 days')).toBeTruthy();
    expect(button('Streak: 12 days. Not played yet today. At risk.')).toBeTruthy();
  });

  it('says that a freeze covered yesterday', async () => {
    setScenario('frozenStreak');
    await openAt(morning, false);
    expect(screen.getByText('A freeze covered yesterday')).toBeTruthy();
    expect(screen.getByText('Frozen')).toBeTruthy();
  });

  it('counts the days of the week in place of a streak for an Occasional player', async () => {
    setScenario('occasional');
    await openAt(evening, false);
    expect(screen.getByText('2 of last 7 days')).toBeTruthy();
    expect(screen.queryByText('At risk')).toBeNull();
  });

  it('tells a milestone on the way back from what reached it, and says it aloud', async () => {
    setScenario('building');
    await openAt(morning, false);
    expect(screen.getByText('Make it three days')).toBeTruthy();
    await act(() => {
      keep({
        sessionId: 'session-daily-5',
        source: 'daily_5',
        date: '2026-12-18',
        creditedDate: '2026-12-18',
        domain: 'geography',
        marks: [true, true, false, true, true],
        elapsedMs: 41_000,
      });
    });
    expect(screen.getByText('Three-day streak. First freeze earned')).toBeTruthy();
    await appState('background');
    await appState('active');
    expect(screen.getByText('Today’s eight is next, if you want it')).toBeTruthy();
  });

  it('asks for the new day’s streak and yesterday when the date turns', async () => {
    setScenario('regular');
    await openAt(new Date(2026, 11, 18, 23, 59, 30), false);
    const call = jest.spyOn(api, 'call');
    await wait(60_000);
    const asked = call.mock.calls.map(([to]) => to);
    expect(asked).toContain(endpoints.getToday);
    expect(asked).toContain(endpoints.getProgress);
    call.mockRestore();
  });
});

describe('the username card on Profile (DS-04 1.3, ONB-07)', () => {
  const time = new Date(2026, 11, 18, 16, 17, 30);

  it('waits for the first finished quiz', async () => {
    await openAt(time, false, '/profile');
    expect(screen.queryByText('You’re QuietFalcon42')).toBeNull();
  });

  it('offers the generated name, and Keep this name saves it for good', async () => {
    await openAt(time, true, '/profile');
    expect(screen.getByRole('header', { name: 'You’re QuietFalcon42' })).toBeTruthy();
    await fireEvent.press(button('Keep this name'));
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
    await openAt(time, true, '/profile');
    await fireEvent.press(button('Keep this name'));
    await wait(20);
    expect(screen.getByRole('header', { name: 'You’re QuietFalcon42' })).toBeTruthy();
    expect(screen.getByText('We couldn’t save your username. Try again.')).toBeTruthy();
    refused.mockRestore();
  });

  it('opens the username screen from Change name (DS-05 board 11)', async () => {
    await openAt(time, true, '/profile');
    await fireEvent.press(button('Change name'));
    expect(screen).toHavePathname('/username');
  });
});

/** A quiz session this device made, left after `answered` questions. */
const realDate = (daysAgo = 0) =>
  new Date(jest.getRealSystemTime() - daysAgo * 24 * 60 * 60 * 1000).toLocaleDateString('sv');
const leftQuiz = (
  quizId: string,
  { expiresAt = '2099-01-01T00:00:00.000Z', date = realDate() } = {},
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
    index: 1,
    phase: 'presenting',
    answers: [{ questionId: 'q0', answer: null, elapsedMs: 1000, pausedMs: 0 }],
    openMs: 0,
    pausedMs: 0,
    savedAt: Date.now(),
  });
};

describe('a quiz left midway (PLAY-07, ADR 0137 decision 4)', () => {
  // Today's noon: the first render, on the real clock, drops progress of an earlier date.
  const time = new Date(new Date().setHours(12, 0, 0, 0));
  const title = 'Pick up where you left off';

  it('goes to Explore for a first-day player, at its place, and opens from there', async () => {
    leftQuiz('quiz-periodic-table');
    await openAt(time, false, '/explore');
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
    expect(screen.getByText('Science · question 2 of 2')).toBeTruthy();
    await fireEvent.press(
      button('Continue The periodic table in ten questions. Science, question 2 of 2.'),
    );
    expect(screen).toHavePathname('/play/session-quiz-quiz-periodic-table');
  });

  it('lies on the seabed when no challenge waits, and is then not on Explore', async () => {
    setScenario('building');
    leftQuiz('quiz-periodic-table');
    await openAt(time, false);
    expect(button('Finish The periodic table in ten questions, 1 of 2 done')).toBeTruthy();
    await act(() => {
      router.navigate('/explore');
    });
    await wait(20);
    expect(screen.queryByText(title)).toBeNull();
  });

  it('goes to Explore when a challenge has its place', async () => {
    setScenario('regular');
    leftQuiz('quiz-periodic-table');
    await openAt(time, false, '/explore');
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
  });

  it('is named by its domain when its title can’t load (ADR 0132 d1)', async () => {
    setScenario('serverErrors');
    leftQuiz('quiz-periodic-table');
    leftQuiz('quiz-famous-firsts');
    await openAt(time, true, '/explore');
    expect(button(/^Continue Science quiz\./)).toBeTruthy();
  });

  it('is kept past midnight until its own expiresAt, then let go', async () => {
    leftQuiz('quiz-periodic-table', { date: realDate(1) });
    leftQuiz('quiz-famous-firsts', { expiresAt: '2026-12-01T00:00:00.000Z' });
    await openAt(time, false, '/explore');
    expect(screen.getAllByRole('button', { name: /^Continue / })).toHaveLength(1);
  });

  it('is offered by Play once the rest is played', async () => {
    setScenario('dayDone');
    leftQuiz('quiz-periodic-table');
    await openAt(time, false);
    await fireEvent.press(button('Finish quiz'));
    expect(screen).toHavePathname('/play/session-quiz-quiz-periodic-table');
  });
});

describe('a Daily 5 left midway (PLAY-07, D5-01)', () => {
  const left = (sessionId: string, date: string) => {
    saveProgress({
      v: 1,
      sessionId,
      source: 'daily_5',
      date,
      startedAt: Date.now(),
      timer: 'standard',
      index: 2,
      phase: 'presenting',
      answers: ['q0', 'q1'].map((questionId) => ({
        questionId,
        answer: null,
        elapsedMs: 1000,
        pausedMs: 0,
      })),
      openMs: 0,
      pausedMs: 0,
      savedAt: Date.now(),
    });
  };

  it('is finished from the seabed before the eight', async () => {
    const time = new Date(new Date().setHours(12, 0, 0, 0));
    const date = time.toLocaleDateString('sv');
    setScenario('building');
    left(`session-daily5-${date}`, date);
    await openAt(time, false);
    expect(button('Finish Daily 5, 2 of 5 done')).toBeTruthy();
    expect(screen.getByText('2 of 5 done')).toBeTruthy();
  });

  it('is dropped at midnight, with no toast: that is the Global Daily’s', async () => {
    const date = realDate(1);
    const id = `session-daily5-${date}`;
    queryClient.setQueryData(['session', 'daily_5', date], { ...daily5SessionFixture, id, date });
    left(id, date);
    await openAt(new Date(new Date().setHours(12, 0, 0, 0)), false);
    expect(screen.queryByText('Yesterday’s quiz closed at midnight.')).toBeNull();
    expect(progressStore.getAllKeys()).toEqual([]);
  });
});

describe('at the largest text (A11Y-03)', () => {
  it('has the same words, goal and Play', async () => {
    setFontScale(3.1);
    await openAt(new Date(2026, 11, 18, 16, 17, 30));
    expect(screen.getByText('2 of 3 today')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Daily goal/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play Daily 5' })).toBeTruthy();
  });
});

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  completionFixture,
  globalDailySessionFixture,
  globalDailySetFixture,
} from '@repo/contracts/fixtures';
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
import { progressStore, queryClient } from '../../lib/api/query-client';
import { storage } from '../../lib/storage';
import { keepSession, keepSet } from '../sync/kept';
import { keepRecord, type NewRecord } from '../sync/outbox';
import { saveProgress } from '../session/session-progress';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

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

/** The daily of `time`'s date, left on its third question. */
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

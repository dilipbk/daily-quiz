import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints } from '@repo/contracts';
import { completionFixture } from '@repo/contracts/fixtures';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { api, setScenario } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { enqueue, progressQuery, useFinished } from '../sync';
import { ResultScreen } from './result-screen';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

const queued = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
const said = () => queued.mock.calls.map(([message]) => message);
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

const finish = (date: string, source: 'global_daily' | 'daily_5' = 'global_daily') => {
  enqueue({
    sessionId: source === 'daily_5' ? `session-daily5-${date}` : `session-${date}`,
    source,
    date,
    creditedDate: date,
    completion: { ...completionFixture, completedAt: `${date}T12:00:00.000Z`, timeZone: 'UTC' },
    domain: 'geography',
    marks: [true, false, true],
    elapsedMs: 41_000,
    xp: 24,
  });
};

/** The result of the last daily finished, as the play screen shows it. */
function Result() {
  const daily = useFinished().at(-1);
  return daily ? <ResultScreen daily={daily} onLeave={() => undefined} /> : null;
}
async function show() {
  await render(
    <QueryClientProvider client={queryClient}>
      <Result />
    </QueryClientProvider>,
  );
  await wait(300);
}

const held = 'Your rank today, Your rank shows when this result syncs.';
const rank = 'Your rank today, Better than 71% of players today';
const saved = 'Saved on this device. Syncs when you’re back online.';
const failed = 'Couldn’t sync yet. We’ll keep trying.';

beforeEach(async () => {
  jest.useFakeTimers({ now: Date.parse('2026-12-18T12:30:00Z') });
  jest.clearAllMocks();
  setScenario('regular');
  await api.ensureGuest();
  await queryClient.query(progressQuery());
});
afterEach(async () => {
  await act(() => {
    onlineManager.setOnline(true);
    setScenario(undefined);
  });
  queryClient.clear();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('a result on its way (RES-05, DS-04 17.16 to 17.18)', () => {
  it('holds the rank’s place while offline, then fills it, said once', async () => {
    onlineManager.setOnline(false);
    finish('2026-12-18');
    await show();
    expect(screen.getByLabelText(held)).toBeTruthy();
    expect(screen.getByText(saved)).toBeTruthy();
    expect(said()).toEqual([]);

    await act(() => {
      onlineManager.setOnline(true);
      finish('2026-12-18');
    });
    await wait(50);
    expect(screen.getByLabelText(rank)).toBeTruthy();
    expect(screen.queryByText(saved)).toBeNull();
    expect(said()).toEqual([rank]);
  });

  it('says nothing of a rank that was there from the start', async () => {
    finish('2026-12-18');
    await wait(50);
    await show();
    expect(screen.getByLabelText(rank)).toBeTruthy();
    expect(said()).toEqual([]);
  });

  it('offers Try now after three failed sends, and lands on the score once it worked', async () => {
    setScenario('resultNotSent');
    await api.ensureGuest();
    jest.spyOn(Math, 'random').mockReturnValue(1);
    const calls = jest.spyOn(api, 'call');
    const sends = () => calls.mock.calls.filter(([to]) => to === endpoints.completeSession).length;
    finish('2026-12-18');
    await show();
    await wait(12_000);
    expect(screen.getByText(failed)).toBeTruthy();
    expect(said()).toEqual([failed]);
    const tryNow = () => screen.getByRole('button', { name: 'Try now' });
    await fireEvent.press(tryNow());
    await wait(1500);
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear();
    await fireEvent.press(tryNow());
    expect(tryNow()).toBeBusy();
    expect(sends()).toBe(4);
    await wait(21_500);
    expect(sends()).toBe(5);
    await wait(300);
    expect(screen.queryByRole('button', { name: 'Try now' })).toBeNull();
    expect(screen.getByLabelText(rank)).toBeTruthy();
    expect(focus).toHaveBeenCalledTimes(1);
    expect(said()).toEqual([failed, rank]);
  });

  it('has no rank for the Daily 5 (DLY-06, 17.14)', async () => {
    finish('2026-12-18', 'daily_5');
    await wait(50);
    await show();
    expect(screen.queryByLabelText(/^Your rank/)).toBeNull();
  });
});

describe('the streak on the result (STK-02)', () => {
  it('says that the server corrected it, once', async () => {
    setScenario('streakCorrected');
    await api.ensureGuest();
    await queryClient.query(progressQuery());
    finish('2026-12-18');
    await show();
    expect(screen.getByLabelText('Streak, 13 days')).toBeTruthy();
    await wait(1500);
    expect(screen.getByLabelText('Streak, 11 days')).toBeTruthy();
    const news = 'Your streak is 11 days. It was updated when this result synced.';
    expect(screen.getByText(news)).toBeTruthy();
    expect(said()).toEqual([rank, news]);
    await screen.unmount();
    await show();
    expect(screen.queryByText(news)).toBeNull();
    expect(said()).toEqual([rank, news]);
  });

  it('counts every day that waits in the outbox', async () => {
    onlineManager.setOnline(false);
    // The regular player's 12 days end yesterday: today and, past midnight, tomorrow.
    finish('2026-12-18');
    finish('2026-12-19');
    await show();
    expect(screen.getByLabelText('Streak, 14 days')).toBeTruthy();
  });
});

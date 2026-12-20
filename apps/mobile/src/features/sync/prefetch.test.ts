import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints, type Endpoint } from '@repo/contracts';
import {
  completedGlobalDailySessionFixture,
  completionFixture,
  globalDailySessionFixture,
  globalDailySetFixture,
} from '@repo/contracts/fixtures';

import { api } from '../../lib/api';
import { ApiError } from '../../lib/api/api-error';
import { clearPlayerData, clearQueries, keptStore, queryClient } from '../../lib/api/query-client';
import { storage } from '../../lib/storage';
import {
  globalDailySessionQuery,
  globalDailySetQuery,
  type GlobalDailySession,
} from '../session/queries';
import { keepRecord, readRecords } from './outbox';
import { prefetchDailies, wakePrefetch } from './prefetch';

jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));
jest.mock('../../lib/local-day', () => ({
  deviceZone: () => 'Asia/Kathmandu',
  deviceToday: () => '2026-12-20',
}));

const sessionOf = (date: string) => ({ ...globalDailySessionFixture, id: `session-${date}`, date });
const asked: string[] = [];

/** The API as the fake answers it: each date its session, and one set for every version. */
function answer({ offline = false, missing = '' } = {}) {
  jest.spyOn(api, 'call').mockImplementation(((
    endpoint: Endpoint,
    input: { body?: { date: string }; params?: { date: string } },
  ) => {
    const date = input.body?.date ?? input.params?.date ?? '';
    asked.push(`${endpoint.id} ${date}`);
    if (offline) return Promise.reject(new ApiError('network_error', 'network_error'));
    if (date === missing) {
      return Promise.reject(new ApiError('daily_not_available', 'x', { status: 404 }));
    }
    if (endpoint.id === endpoints.createSession.id) return Promise.resolve(sessionOf(date));
    return Promise.resolve(globalDailySetFixture);
  }) as never);
}
const keptDates = () => keptStore.getAllKeys().sort();

beforeEach(() => {
  // 10:00 in Kathmandu on 20 December.
  jest.useFakeTimers({ now: Date.parse('2026-12-20T04:15:00Z') });
  asked.length = 0;
});

afterEach(() => {
  jest.restoreAllMocks();
  clearPlayerData();
  queryClient.clear();
  storage.remove('flagOverrides');
  jest.useRealTimers();
});

describe('the kept dailies: today and tomorrow on the phone (OFF-01, DLY-07)', () => {
  it("fetches and keeps today's and tomorrow's Global Daily, each with its questions", async () => {
    answer();
    await prefetchDailies();
    expect(asked).toEqual([
      'sessions.create 2026-12-20',
      `dailies.globalSet 2026-12-20`,
      'sessions.create 2026-12-21',
      `dailies.globalSet 2026-12-21`,
    ]);
    expect(keptDates()).toEqual(['2026-12-20', '2026-12-21']);
  });

  it('fetches nothing it already keeps', async () => {
    answer();
    await prefetchDailies();
    asked.length = 0;
    await prefetchDailies();
    expect(asked).toEqual([]);
  });

  it("keeps today when tomorrow's daily isn't published yet, and asks for tomorrow next time", async () => {
    answer({ missing: '2026-12-21' });
    await prefetchDailies();
    expect(keptDates()).toEqual(['2026-12-20']);
    answer();
    await prefetchDailies();
    expect(keptDates()).toEqual(['2026-12-20', '2026-12-21']);
  });

  it('keeps a daily Today fetched itself, with no prefetch', async () => {
    answer();
    const session = await queryClient.query(globalDailySessionQuery('2026-12-20'));
    await queryClient.query(globalDailySetQuery(session));
    expect(keptDates()).toEqual(['2026-12-20']);
  });

  it('opens a kept daily offline after the cache is cleared, as after an app update (5.4)', async () => {
    answer();
    await prefetchDailies();
    clearQueries();
    queryClient.clear(); // the next launch
    asked.length = 0;
    answer({ offline: true });
    // A screen shows the kept data at once; its refetch waits for the network.
    const fresh = { staleTime: Infinity };
    const session = await queryClient.query({ ...globalDailySessionQuery('2026-12-21'), ...fresh });
    expect(session).toEqual(sessionOf('2026-12-21'));
    expect(await queryClient.query(globalDailySetQuery(session))).toEqual(globalDailySetFixture);
    expect(asked).not.toContain('sessions.create 2026-12-21');
  });

  it('ignores a kept daily in a shape this version cannot read', async () => {
    keptStore.set('2026-12-20', JSON.stringify({ session: { id: 1 }, set: 'questions' }));
    answer();
    await prefetchDailies();
    expect(asked).toContain('sessions.create 2026-12-20');
  });

  it('drops a kept daily once its date is over everywhere', async () => {
    answer();
    await prefetchDailies();
    jest.setSystemTime(Date.parse('2026-12-22T12:00:00Z'));
    await prefetchDailies();
    expect(keptDates()).toEqual(['2026-12-22', '2026-12-23']);
  });

  it('settles a completion the server already holds when the session comes back completed', async () => {
    const completed = completedGlobalDailySessionFixture as GlobalDailySession;
    const { date } = completed;
    keepRecord({
      sessionId: completed.id,
      playerId: 'player-1',
      idempotencyKey: 'key',
      completion: completionFixture,
      date,
      creditedDate: date,
      domain: 'geography',
      marks: [true],
      elapsedMs: 1000,
      xp: 24,
    });
    jest.spyOn(api, 'call').mockResolvedValue(completed);
    await queryClient.query(globalDailySessionQuery(date));
    expect(readRecords()[0]?.result).toEqual(completed.result);
  });
});

describe('when the prefetch runs: at a random time (roadmap §7, spec §15.4)', () => {
  beforeEach(() => {
    storage.set('flagOverrides', JSON.stringify({ globalDaily: true }));
  });

  it('waits 5 to 60 s after launch, a return or a reconnection, so a push burst spreads out', async () => {
    answer();
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    wakePrefetch();
    await jest.advanceTimersByTimeAsync(32_499);
    expect(asked).toEqual([]);
    await jest.advanceTimersByTimeAsync(1);
    expect(keptDates()).toEqual(['2026-12-20', '2026-12-21']);
  });

  it('waits up to 15 min after the date turns with the app open, so midnight is no spike', async () => {
    answer();
    jest.spyOn(Math, 'random').mockReturnValue(0);
    wakePrefetch();
    await jest.advanceTimersByTimeAsync(5000);
    asked.length = 0;
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    // Midnight in Kathmandu is 18:15 UTC: 14 h after 04:15, then half of 15 min.
    await jest.advanceTimersByTimeAsync(14 * 3_600_000 - 5000 + 449_999);
    expect(asked).toEqual([]);
    await jest.advanceTimersByTimeAsync(1);
    expect(asked).toContain('sessions.create 2026-12-22');
  });

  it('does nothing while the Global Daily is switched off', async () => {
    storage.remove('flagOverrides');
    answer();
    wakePrefetch();
    await jest.advanceTimersByTimeAsync(24 * 3_600_000);
    expect(asked).toEqual([]);
  });
});

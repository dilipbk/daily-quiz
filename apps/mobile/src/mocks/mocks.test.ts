/// <reference types="node" />
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints } from '@repo/contracts';
import { completionFixture, progressQueryFixture as query } from '@repo/contracts/fixtures';
import * as SecureStore from 'expo-secure-store';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { env } from '../lib/env';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

const scope = globalThis as unknown as { __DEV__: boolean };
const fetchMock = jest.fn<typeof fetch>();

/** The app's modules as a launch loads them, with a scenario in the shell's store. */
function launch(scenario?: string) {
  let loaded: unknown;
  jest.isolateModules(() => {
    const { storage } = jest.requireActual<typeof import('../lib/storage')>('../lib/storage');
    if (scenario !== undefined) storage.set('scenario', scenario);
    loaded = {
      storage,
      cache: jest.requireActual('../lib/api/query-client'),
      data: jest.requireActual('../lib/api'),
    };
  });
  // Expo installs its own `fetch` each time its modules load.
  globalThis.fetch = fetchMock;
  return loaded as {
    storage: typeof import('../lib/storage').storage;
    cache: typeof import('../lib/api/query-client');
    data: typeof import('../lib/api');
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  fetchMock.mockRejectedValue(new TypeError('Network request failed'));
});
afterEach(() => {
  scope.__DEV__ = true;
  jest.useRealTimers();
});

describe('the fake server in the app (§19.6, ADR 0042)', () => {
  it('a stored scenario answers, and fake mode never reads or writes SecureStore', async () => {
    const { data } = launch('newPlayer');
    await expect(data.api.call(endpoints.getMe, {})).resolves.toMatchObject({ kind: 'guest' });
    await data.api.forget({ guest: true });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it.each([undefined, 'no-such-scenario'])(
    'the real API answers when the scenario is %s',
    async (name) => {
      const { data } = launch(name);
      await data.api.call(endpoints.getConfig, {}).catch(() => undefined);
      expect(fetchMock).toHaveBeenCalledWith(`${env.apiUrl}/config`, expect.anything());
    },
  );

  it('ADR 0042: outside __DEV__ a stored scenario is ignored', async () => {
    scope.__DEV__ = false;
    const { data } = launch('newPlayer');
    expect(data.scenarios).toEqual([]);
    await data.api.call(endpoints.getConfig, {}).catch(() => undefined);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('switching the scenario clears the cache and answers the next request', async () => {
    const { cache, data, storage } = launch();
    cache.keepPlayer('player-real');
    cache.queryClient.setQueryData(['me'], 'of the real player');

    data.setScenario('hundredDayStreak');
    expect(cache.queryClient.getQueryData(['me'])).toBeUndefined();
    expect(cache.cacheStore.getString('playerId')).toBeUndefined();
    await expect(data.api.call(endpoints.getProgress, { query })).resolves.toMatchObject({
      streak: { current: 100 },
    });

    data.setScenario(undefined);
    expect(storage.getString('scenario')).toBeUndefined();
    await expect(data.api.call(endpoints.getConfig, {})).rejects.toMatchObject({
      code: 'network_error',
    });
    cache.queryClient.clear();
  });

  it('ADR 0139: the fake’s days are the device’s, so a player keeps their type on any date', async () => {
    jest.setSystemTime(new Date('2027-03-01T12:00:00'));
    const { data } = launch('building');
    await expect(data.api.call(endpoints.getToday, { query })).resolves.toMatchObject({
      asOfDate: '2027-03-01',
      playedDates: ['2027-02-27', '2027-02-28'],
    });
  });

  it('STK-03: credits the local date a completion finished on, as of the device’s today', async () => {
    jest.setSystemTime(new Date('2027-03-02T12:00:00'));
    const { data } = launch('newPlayer');
    const result = await data.api.call(
      endpoints.completeSession,
      {
        params: { sessionId: 'session-2027-02-28' },
        // 28 February in UTC, and past midnight in Kathmandu.
        body: { ...completionFixture, completedAt: '2027-02-28T18:30:00.000Z' },
      },
      { idempotencyKey: 'key-1' },
    );
    expect(result).toMatchObject({
      creditedDate: '2027-03-01',
      progress: { asOfDate: '2027-03-02', xp: { today: 0 } },
    });
  });

  it('a sign-in that ends after the scenario changed does not name the player', async () => {
    const { cache, data } = launch('slowNetwork');
    const late = data.api.ensureGuest();
    data.setScenario('newPlayer');
    await jest.advanceTimersByTimeAsync(20_000);
    await late;
    expect(cache.cacheStore.getString('playerId')).toBeUndefined();
  });

  it('choosing the current scenario again keeps the client, with whatever it is doing', () => {
    const { data } = launch('newPlayer');
    const before = data.api;
    data.setScenario('newPlayer');
    expect(data.api).toBe(before);
  });

  it('puts in an answer the marker that CI looks for in the web build', async () => {
    const { data } = launch('newPlayer');
    const answer = await data.api.callIfChanged(endpoints.getConfig, {}, undefined);
    expect(answer?.etag).toContain('octoday-fake-server');
    const ci = readFileSync(join(__dirname, '../../../../.github/workflows/ci.yml'), 'utf8');
    expect(ci).toContain('octoday-fake-server');
  });
});

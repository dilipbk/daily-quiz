import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import * as Updates from 'expo-updates';
import { createElement, type PropsWithChildren } from 'react';
import type { MMKV } from 'react-native-mmkv';

import { reportError } from '../reporter';

type QueryClientModule = typeof import('./query-client');

jest.mock('../reporter', () => ({ reportError: jest.fn() }));
jest.mock('expo-updates', () => ({ __esModule: true, updateId: 'bundle-1' }));
// One disk for every launch: a real store outlives the modules that a launch loads again.
jest.mock('../storage', () => {
  const { createMockMMKV } = jest.requireActual<
    typeof import('react-native-mmkv/lib/createMMKV/createMockMMKV')
  >('react-native-mmkv/lib/createMMKV/createMockMMKV');
  const scope = globalThis as { disk?: Map<string, MMKV> };
  const disk = (scope.disk ??= new Map());
  return {
    createStore: (id: string) => {
      const store = disk.get(id) ?? createMockMMKV({ id });
      disk.set(id, store);
      return store;
    },
  };
});

const day = 24 * 60 * 60 * 1000;
const running: QueryClientModule[] = [];

/** The app's query client as a launch makes it, over what the disk holds. */
function launch(): QueryClientModule {
  let loaded: QueryClientModule | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual<QueryClientModule>('./query-client');
  });
  if (!loaded) throw new Error('The module did not load.');
  running.push(loaded);
  return loaded;
}

/** Fetches once, and waits until the throttled write has passed. */
async function saveQuery(
  { queryClient }: QueryClientModule,
  key: string,
  queryFn: () => Promise<unknown> = () => Promise.resolve(`saved ${key}`),
  meta?: Record<string, unknown>,
) {
  await queryClient.query({ queryKey: [key], queryFn, meta, retry: false }).catch(() => undefined);
  await jest.advanceTimersByTimeAsync(1100);
}

const onDisk = () =>
  JSON.stringify(['queries', 'playerId'].map((key) => launch().cacheStore.getString(key)));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-16T09:00:00Z') });
  jest.mocked(reportError).mockClear();
});
afterEach(() => {
  for (const { queryClient, cacheStore } of running.splice(0)) {
    queryClient.clear();
    cacheStore.clearAll();
  }
  jest.useRealTimers();
  jest.replaceProperty(Updates, 'updateId', 'bundle-1');
});

describe('the persisted query cache (OFF-07, ADR 0122)', () => {
  it('OFF-07: a saved query is in the cache before the first render, and refetches in the background', async () => {
    await saveQuery(launch(), 'daily');
    const { queryClient } = launch();
    const seen: unknown[] = [];
    await renderHook(
      () => {
        const { data } = useQuery({ queryKey: ['daily'], queryFn: () => Promise.resolve('new') });
        seen.push(data);
      },
      {
        wrapper: ({ children }: PropsWithChildren) =>
          createElement(QueryClientProvider, { client: queryClient }, children),
      },
    );
    expect(seen[0]).toBe('saved daily');
    await waitFor(() => {
      expect(seen.at(-1)).toBe('new');
    });
  });

  it('OFF-07: a cache from another bundle is dropped', async () => {
    await saveQuery(launch(), 'daily');
    jest.replaceProperty(Updates, 'updateId', 'bundle-2');
    expect(launch().queryClient.getQueryData(['daily'])).toBeUndefined();
    expect(onDisk()).not.toContain('saved daily');
  });

  it('OFF-07: a query older than 7 days, or from the future, is dropped, whatever was saved since', async () => {
    const first = launch();
    await saveQuery(first, 'old');
    jest.setSystemTime(Date.now() + 6 * day);
    await saveQuery(first, 'newer');

    jest.setSystemTime(Date.now() + 2 * day);
    const later = launch().queryClient;
    expect(later.getQueryData(['old'])).toBeUndefined();
    expect(later.getQueryData(['newer'])).toBe('saved newer');

    jest.setSystemTime(new Date('2026-12-01T09:00:00Z'));
    expect(launch().queryClient.getQueryData(['newer'])).toBeUndefined();
  });

  it('OFF-07: a saved query outlives a refetch that fails', async () => {
    const first = launch();
    await saveQuery(first, 'daily');
    await saveQuery(first, 'daily', () => Promise.reject(new Error('down')));
    expect(first.queryClient.getQueryState(['daily'])?.status).toBe('error');

    expect(launch().queryClient.getQueryState(['daily'])).toMatchObject({
      data: 'saved daily',
      status: 'success',
      error: null,
    });
  });

  it('SEC-02: mutations, failures and persist: false are never written', async () => {
    const app = launch();
    await app.queryClient
      .getMutationCache()
      .build(app.queryClient, { mutationFn: () => Promise.resolve('mutated') })
      .execute(undefined);
    await saveQuery(app, 'failed', () => Promise.reject(new Error('down')));
    await saveQuery(app, 'private', undefined, { persist: false });
    await saveQuery(app, 'public');

    const written = onDisk();
    expect(written).toContain('saved public');
    for (const word of ['mutated', 'failed', 'private']) expect(written).not.toContain(word);
  });

  it('a file that cannot be read is dropped', () => {
    launch().cacheStore.set('queries', '{"buster": oops');
    expect(launch().cacheStore.getString('queries')).toBeUndefined();
  });
});

describe('whose cache it is (ADR 0122, decision 9)', () => {
  it('a new player id clears the cache, and is reported once without either id', async () => {
    const first = launch();
    first.keepPlayer('player-old');
    await saveQuery(first, 'daily');
    expect(reportError).not.toHaveBeenCalled();

    const second = launch();
    second.keepPlayer('player-old');
    expect(second.queryClient.getQueryData(['daily'])).toBe('saved daily');

    second.keepPlayer('player-new');
    second.keepPlayer('player-new');
    launch().keepPlayer('player-new');
    expect(second.queryClient.getQueryData(['daily'])).toBeUndefined();
    expect(onDisk()).not.toContain('saved daily');
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(String(jest.mocked(reportError).mock.calls[0]?.[0])).not.toContain('player-');
  });

  it('a query fetched before the first guest stays', async () => {
    const app = launch();
    await saveQuery(app, 'config');
    app.keepPlayer('player-first');
    expect(app.queryClient.getQueryData(['config'])).toBe('saved config');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('clearPlayerData empties memory and disk, and what is on screen loads again', async () => {
    const app = launch();
    app.keepPlayer('player-0001');
    let answer = 'first';
    const view = await renderHook(
      () => useQuery({ queryKey: ['me'], queryFn: () => Promise.resolve(answer) }).data,
      {
        wrapper: ({ children }: PropsWithChildren) =>
          createElement(QueryClientProvider, { client: app.queryClient }, children),
      },
    );
    await waitFor(() => {
      expect(view.result.current).toBe('first');
    });
    await saveQuery(app, 'daily');

    answer = 'second';
    app.clearPlayerData();
    expect(app.queryClient.getQueryData(['me'])).toBeUndefined();
    expect(app.queryClient.getQueryData(['daily'])).toBeUndefined();
    expect(onDisk()).toBe('[null,null]');
    await waitFor(() => {
      expect(view.result.current).toBe('second');
    });

    app.keepPlayer('player-0002');
    expect(reportError).not.toHaveBeenCalled();
  });
});

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Completion, CompletionResult, Endpoint, Progress, Today } from '@repo/contracts';
import { endpoints } from '@repo/contracts';
import {
  completionFixture,
  completionResultFixture,
  newPlayerProgressFixture,
  todayFixtures,
} from '@repo/contracts/fixtures';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import { createElement, type ReactNode } from 'react';

import * as apiModule from '../../lib/api';
import { ApiError } from '../../lib/api/api-error';
import * as queryClientModule from '../../lib/api/query-client';
import * as reporter from '../../lib/reporter';
import * as outboxModule from './outbox';
import { progressQuery, useOptimisticProgress } from './progress';
import * as sendModule from './send';

// One store per id for every copy of the modules, as the disk is for every launch of the app.
jest.mock('../../lib/storage', () => {
  const actual = jest.requireActual<typeof import('../../lib/storage')>('../../lib/storage');
  const shared = globalThis as { mockStores?: Map<string, ReturnType<typeof actual.createStore>> };
  const stores = (shared.mockStores ??= new Map());
  const createStore = (id: string) => {
    if (!stores.has(id)) {
      const store = actual.createStore(id);
      const listen = store.addOnValueChangedListener.bind(store);
      // As on a device, where a change is told only after the code that made it has gone on.
      store.addOnValueChangedListener = (onChanged) =>
        listen((key) => {
          queueMicrotask(() => {
            onChanged(key);
          });
        });
      stores.set(id, store);
    }
    return stores.get(id) as ReturnType<typeof actual.createStore>;
  };
  return { ...actual, createStore, storage: createStore('shell') };
});
jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

let reported = jest.spyOn(reporter, 'reportError');

interface Modules {
  readonly api: typeof apiModule;
  readonly outbox: typeof outboxModule;
  readonly send: typeof sendModule;
  readonly queries: typeof queryClientModule;
}
const first: Modules = {
  api: apiModule,
  outbox: outboxModule,
  send: sendModule,
  queries: queryClientModule,
};

/** The app again after a kill: new modules over the same stores. */
function relaunch(): Modules {
  let modules: Modules | undefined;
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports -- a fresh copy needs `require`; Jest has no dynamic import here */
    modules = {
      api: require('../../lib/api') as Modules['api'],
      outbox: require('./outbox') as Modules['outbox'],
      send: require('./send') as Modules['send'],
      queries: require('../../lib/api/query-client') as Modules['queries'],
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
  });
  if (!modules) throw new Error('No modules loaded.');
  return modules;
}

/** The server's side: every arrival, and the one result credited per session (ADR 0121 d1). */
const server = {
  arrivals: [] as { key: string | undefined; body: string; launch: number }[],
  credited: new Map<string, CompletionResult>(),
};
const resultFor = (sessionId: string): CompletionResult => ({
  ...completionResultFixture,
  sessionId,
  progress: {
    ...newPlayerProgressFixture,
    streak: { ...newPlayerProgressFixture.streak, current: 12 },
  },
});
type Answer = (sessionId: string) => Promise<CompletionResult>;
const credit: Answer = (sessionId) => {
  const result = server.credited.get(sessionId) ?? resultFor(sessionId);
  server.credited.set(sessionId, result);
  return Promise.resolve(result);
};
const refuse =
  (code: string, status: number, retryAfterSeconds?: number): Answer =>
  () =>
    Promise.reject(new ApiError(code, code, { status, retryAfterSeconds }));
/** Never answered. Only for calls the outbox doesn't make: it waits on its own calls. */
const never: Answer = () => new Promise(() => undefined);

/** Answers each `sessions.complete` of one launch's client with the next answer, then the last. */
function answerCompletions({ api }: Modules, launch: number, ...answers: Answer[]) {
  return jest.spyOn(api.api, 'call').mockImplementation(((
    endpoint: Endpoint,
    input: { params: { sessionId: string }; body: Completion },
    options?: { idempotencyKey?: string },
  ) => {
    // By id: a relaunch loads its own copy of the registry.
    if (endpoint.id !== endpoints.completeSession.id) return never('');
    server.arrivals.push({
      key: options?.idempotencyKey,
      body: JSON.stringify(input.body),
      launch,
    });
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    return (answer ?? never)(input.params.sessionId);
  }) as never);
}

const finish = (
  { send }: Modules,
  date: string,
  source: 'global_daily' | 'daily_5' = 'global_daily',
) => {
  send.enqueue({
    source,
    sessionId: `session-${date}`,
    completion: completionFixture,
    date,
    creditedDate: date,
    domain: 'geography',
    marks: [true, false, true],
    elapsedMs: 41_000,
    xp: 24,
  });
};
const stateOf = async ({ outbox }: Pick<Modules, 'outbox'>, date: string) => {
  const { result } = await renderHook(outbox.useFinished);
  return result.current.find(({ sessionId }) => sessionId === `session-${date}`);
};
const flush = () => act(() => jest.advanceTimersByTimeAsync(0));

beforeEach(() => {
  reported = jest.spyOn(reporter, 'reportError').mockImplementation(() => undefined);
  jest.useFakeTimers({ now: Date.parse('2026-12-20T12:00:00Z') });
  queryClientModule.cacheStore.set('playerId', 'player-1');
  onlineManager.setOnline(true);
});

afterEach(() => {
  jest.restoreAllMocks();
  queryClientModule.clearPlayerData();
  queryClientModule.queryClient.clear();
  server.arrivals = [];
  server.credited.clear();
  jest.useRealTimers();
});

describe('sending the outbox (OFF-03)', () => {
  it('writes the record before the first send, then keeps the result and the server progress', async () => {
    const call = answerCompletions(first, 1, credit);
    call.mockImplementationOnce(() => {
      expect(queryClientModule.outboxStore.getAllKeys()).toEqual(['session-2026-12-20']);
      return credit('session-2026-12-20');
    });
    finish(first, '2026-12-20');
    await flush();
    expect(call).toHaveBeenCalledTimes(1);
    expect(await stateOf(first, '2026-12-20')).toMatchObject({
      sync: 'synced',
      result: resultFor('session-2026-12-20'),
    });
    expect(queryClientModule.queryClient.getQueryData(progressQuery().queryKey)).toEqual(
      resultFor('session-2026-12-20').progress,
    );
  });

  it('sends with an idempotency key that a second finish of the session does not change', async () => {
    answerCompletions(first, 1, credit);
    finish(first, '2026-12-20');
    finish(first, '2026-12-20');
    await flush();
    expect(server.arrivals).toHaveLength(1);
    expect(server.arrivals[0]?.key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('keeps newer progress than a repeat answers with, and asks for it again (OFF-03)', async () => {
    const { queryKey } = progressQuery();
    const newer = {
      ...newPlayerProgressFixture,
      serverTime: '2026-12-20T11:59:00.000Z',
      streak: { ...newPlayerProgressFixture.streak, current: 13 },
    };
    queryClientModule.queryClient.setQueryData(queryKey, newer);
    const refetch = jest.spyOn(queryClientModule.queryClient, 'invalidateQueries');
    answerCompletions(first, 1, credit);
    finish(first, '2026-12-20');
    await flush();
    expect(queryClientModule.queryClient.getQueryData(queryKey)).toEqual(newer);
    expect(refetch).toHaveBeenCalledWith({ queryKey });
  });

  it('settles a record kept before the first sign-in once the player is known', async () => {
    queryClientModule.cacheStore.remove('playerId');
    onlineManager.setOnline(false);
    finish(first, '2026-12-20');
    await flush();
    answerCompletions(first, 1, credit);
    queryClientModule.cacheStore.set('playerId', 'player-1');
    onlineManager.setOnline(true);
    await act(() => sendModule.syncOutbox());
    await act(() => sendModule.syncOutbox());
    expect(server.arrivals).toHaveLength(1);
    expect(await stateOf(first, '2026-12-20')).toMatchObject({ sync: 'synced' });
  });

  const sources = ['global_daily', 'daily_5'] as const;
  it.each(sources)(
    'syncs a %s exactly once when the app is killed mid-send (OFF-03)',
    async (source) => {
      // Before the kill the server credits it, and the answer never arrives.
      let lost: () => void = () => undefined;
      answerCompletions(first, 1, (sessionId) =>
        credit(sessionId).then(
          () =>
            new Promise((_, reject) => {
              lost = () => {
                reject(new ApiError('network_error', 'network_error'));
              };
            }),
        ),
      );
      finish(first, '2026-12-20', source);
      await flush();
      expect(await stateOf(first, '2026-12-20')).toMatchObject({ sync: 'waiting', sending: true });

      const second = relaunch();
      answerCompletions(second, 2, credit);
      second.queries.cacheStore.set('playerId', 'player-1');
      await act(() => second.send.syncOutbox());

      expect(server.arrivals.map(({ launch }) => launch)).toEqual([1, 2]);
      expect(new Set(server.arrivals.map(({ key }) => key)).size).toBe(1);
      expect(new Set(server.arrivals.map(({ body }) => body)).size).toBe(1);
      expect(server.credited.size).toBe(1);
      // The relaunch has its own React, so it is read without a hook.
      const synced = () => second.outbox.readRecords().map(({ result }) => result);
      expect(synced()).toEqual([resultFor('session-2026-12-20')]);
      // The killed launch's call ends with it, and changes nothing.
      await act(() => {
        lost();
      });
      expect(synced()).toEqual([resultFor('session-2026-12-20')]);
    },
  );

  it('sends each record once when launch, reconnection and return to the app come together', async () => {
    answerCompletions(first, 1, credit);
    queryClientModule.outboxStore.set(
      'session-2026-12-21',
      JSON.stringify({
        sessionId: 'session-2026-12-21',
        playerId: 'player-1',
        idempotencyKey: 'key-1',
        completion: completionFixture,
      }),
    );
    await act(() =>
      Promise.all([sendModule.syncOutbox(), sendModule.syncOutbox(), sendModule.syncOutbox()]),
    );
    expect(server.arrivals).toHaveLength(1);
  });

  it('sends nothing offline, and counts nothing', async () => {
    answerCompletions(first, 1, credit);
    onlineManager.setOnline(false);
    finish(first, '2026-12-20');
    await flush();
    await act(() => jest.advanceTimersByTimeAsync(60 * 60_000));
    expect(server.arrivals).toHaveLength(0);
    expect((await stateOf(first, '2026-12-20'))?.sync).toBe('waiting');
  });

  it.each(sources)(
    'backs off after a failure of a %s, shows it failed after three, and Try now sends at once',
    async (source) => {
      answerCompletions(
        first,
        1,
        refuse('service_unavailable', 503),
        refuse('timeout', 0),
        refuse('invalid_response', 404),
        credit,
      );
      // The jitter at its longest: 2 s, then 4 s.
      jest.spyOn(Math, 'random').mockReturnValue(1);
      finish(first, '2026-12-20', source);
      await flush();
      expect(server.arrivals).toHaveLength(1);
      // A trigger before the backoff has passed sends nothing.
      await act(() => jest.advanceTimersByTimeAsync(1999));
      await act(() => sendModule.syncOutbox());
      expect(server.arrivals).toHaveLength(1);
      // The backoff's own timer sends again.
      await act(() => jest.advanceTimersByTimeAsync(1));
      expect(server.arrivals).toHaveLength(2);
      expect((await stateOf(first, '2026-12-20'))?.sync).toBe('waiting');
      await act(() => jest.advanceTimersByTimeAsync(3999));
      expect(server.arrivals).toHaveLength(2);
      await act(() => jest.advanceTimersByTimeAsync(1));
      expect(server.arrivals).toHaveLength(3);
      // A proxy's 404 is not the API's refusal: it is the third failure, not a refusal.
      expect((await stateOf(first, '2026-12-20'))?.sync).toBe('failed');
      expect(reported).not.toHaveBeenCalled();

      let answer: () => void = () => undefined;
      jest.spyOn(apiModule.api, 'call').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answer = () => {
              resolve(credit('session-2026-12-20'));
            };
          }),
      );
      const sent = sendModule.retryNow();
      await flush();
      expect(await stateOf(first, '2026-12-20')).toMatchObject({ sync: 'failed', sending: true });
      await act(() => {
        answer();
        return sent;
      });
      expect(await stateOf(first, '2026-12-20')).toMatchObject({ sync: 'synced', sending: false });
    },
  );

  it('sends again after a trigger that came in the last moment of the wait', async () => {
    answerCompletions(first, 1, refuse('service_unavailable', 503), credit);
    jest.spyOn(Math, 'random').mockReturnValue(1);
    finish(first, '2026-12-20');
    await flush();
    await act(() => jest.advanceTimersByTimeAsync(1999));
    // The wait ends while the outbox looks at what is due, as with a timer that fires early.
    const end = performance.now() + 1;
    const clock = jest.spyOn(performance, 'now');
    clock.mockReturnValueOnce(end - 0.4).mockReturnValueOnce(end + 0.1);
    await act(() => sendModule.syncOutbox());
    expect(server.arrivals).toHaveLength(1);
    await act(() => jest.advanceTimersByTimeAsync(10));
    expect(server.arrivals).toHaveLength(2);
  });

  it('waits as long as Retry-After says, whatever the device clock does', async () => {
    answerCompletions(first, 1, refuse('rate_limited', 429, 30), credit);
    finish(first, '2026-12-20');
    await flush();
    jest.setSystemTime(Date.parse('2026-12-19T12:00:00Z'));
    await act(() => jest.advanceTimersByTimeAsync(29_000));
    expect(server.arrivals).toHaveLength(1);
    await act(() => jest.advanceTimersByTimeAsync(1000));
    expect(server.arrivals).toHaveLength(2);
  });

  it('Try now keeps to a running Retry-After, busy until the send goes (RES-05)', async () => {
    const unavailable = refuse('service_unavailable', 503);
    answerCompletions(first, 1, unavailable, unavailable, refuse('rate_limited', 429, 30), credit);
    finish(first, '2026-12-20');
    await flush();
    // It forgets the outbox's own backoff.
    await act(() => sendModule.retryNow());
    await act(() => sendModule.retryNow());
    expect(server.arrivals).toHaveLength(3);
    expect(await stateOf(first, '2026-12-20')).toMatchObject({ sync: 'failed', sending: false });

    await act(() => sendModule.retryNow());
    await act(() => sendModule.retryNow());
    expect(server.arrivals).toHaveLength(3);
    expect(await stateOf(first, '2026-12-20')).toMatchObject({ sync: 'failed', sending: true });
    await act(() => jest.advanceTimersByTimeAsync(29_999));
    expect(server.arrivals).toHaveLength(3);
    await act(() => jest.advanceTimersByTimeAsync(1));
    expect(server.arrivals).toHaveLength(4);
    expect(new Set(server.arrivals.map(({ key }) => key)).size).toBe(1);
    expect(await stateOf(first, '2026-12-20')).toMatchObject({ sync: 'synced', sending: false });
  });

  it('stops for good on a refusal a repeat cannot change, and reports its code only', async () => {
    answerCompletions(first, 1, refuse('not_found', 404));
    finish(first, '2026-12-20');
    await flush();
    await act(() => sendModule.retryNow());
    await act(() => jest.advanceTimersByTimeAsync(60 * 60_000));
    expect(server.arrivals).toHaveLength(1);
    expect((await stateOf(first, '2026-12-20'))?.sync).toBe('refused');
    expect(reported).toHaveBeenCalledTimes(1);
    const message = String(reported.mock.calls[0]?.[0]);
    expect(message).toContain('not_found');
    expect(message).not.toMatch(/session-|player-|key/);
  });

  it('sends a record as no other player, and keeps no answer given to another', async () => {
    answerCompletions(first, 1, () => {
      // The client renewed its session as someone else during the call.
      queryClientModule.cacheStore.set('playerId', 'player-2');
      return Promise.reject(new ApiError('not_found', 'not_found', { status: 404 }));
    });
    finish(first, '2026-12-20');
    await flush();
    expect((await stateOf(first, '2026-12-20'))?.sync).toBe('waiting');
    await act(() => sendModule.retryNow());
    expect(server.arrivals).toHaveLength(1);
  });

  it('does not bring back a record cleared while it was being sent', async () => {
    let answer: (result: CompletionResult) => void = () => undefined;
    answerCompletions(first, 1, () => new Promise((resolve) => (answer = resolve)));
    finish(first, '2026-12-20');
    await flush();
    queryClientModule.clearPlayerData();
    await act(() => {
      answer(resultFor('session-2026-12-20'));
    });
    expect(queryClientModule.outboxStore.getAllKeys()).toEqual([]);
  });

  it('loads progress and today again after an answer that came too late to use', async () => {
    const { queryClient, outboxStore } = queryClientModule;
    const { queryKey } = progressQuery();
    queryClient.setQueryData(queryKey, newPlayerProgressFixture);
    queryClient.setQueryData(['today'], todayFixtures.firstDay);
    let answer: (result: CompletionResult) => void = () => undefined;
    answerCompletions(first, 1, () => new Promise((resolve) => (answer = resolve)));
    finish(first, '2026-12-20');
    await flush();
    outboxStore.remove('session-2026-12-20');
    await act(() => {
      answer(resultFor('session-2026-12-20'));
    });
    for (const key of [queryKey, ['today']]) {
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
    }
    expect(queryClient.getQueryData(queryKey)).toEqual(newPlayerProgressFixture);
  });

  it('keeps the synced day over an older answer of today that was under way (STK-01)', async () => {
    const { queryClient } = queryClientModule;
    queryClient.setQueryData(['today'], todayFixtures.firstDay);
    let stale: (today: Today) => void = () => undefined;
    void queryClient
      .query({
        queryKey: ['today'],
        queryFn: () => new Promise<Today>((resolve) => (stale = resolve)),
      })
      .catch(() => undefined);
    answerCompletions(first, 1, credit);
    finish(first, '2026-12-20');
    await flush();
    await act(() => {
      stale(todayFixtures.firstDay);
    });
    expect(queryClient.getQueryData(['today'])).toMatchObject({ daysPlayed: 1 });
  });

  describe('a kill after an answer, before the query cache was written (OFF-03)', () => {
    const { progress } = resultFor('session-2026-12-20');
    const at = (serverTime: string) => ({ ...progress, serverTime });
    const cachedAfterRestart = async (cached?: Progress) => {
      onlineManager.setOnline(false);
      finish(first, '2026-12-20');
      const [record] = outboxModule.readRecords();
      const result = {
        ...resultFor('session-2026-12-20'),
        progress: at('2026-12-20T12:00:00.000Z'),
      };
      outboxModule.settle('session-2026-12-20', { result }, record?.idempotencyKey ?? '');
      const { queryClient } = queryClientModule;
      if (cached) queryClient.setQueryData(progressQuery().queryKey, cached);
      await act(() => sendModule.syncOutbox());
      return queryClient.getQueryData(progressQuery().queryKey);
    };

    it('takes the progress from the record, offline too', async () => {
      const kept = at('2026-12-20T12:00:00.000Z');
      expect(await cachedAfterRestart()).toEqual(kept);
      const old = { ...newPlayerProgressFixture, serverTime: '2026-12-20T11:00:00.000Z' };
      expect(await cachedAfterRestart(old)).toEqual(kept);
    });

    it('keeps newer progress than the record has', async () => {
      const newer = { ...newPlayerProgressFixture, serverTime: '2026-12-20T13:00:00.000Z' };
      expect(await cachedAfterRestart(newer)).toEqual(newer);
    });
  });

  describe('the streak the player saw against the server’s (STK-02)', () => {
    const corrected = async () => (await renderHook(outboxModule.useCorrection)).result.current;
    const progressAt = (current: number, lastCreditedDate: string) => ({
      ...newPlayerProgressFixture,
      streak: { ...newPlayerProgressFixture.streak, current, lastCreditedDate },
    });
    const answerWith = (progress: Progress) => {
      server.credited.set('session-2026-12-20', {
        ...resultFor('session-2026-12-20'),
        progress,
      });
      answerCompletions(first, 1, credit);
    };
    beforeEach(() => {
      const { queryKey } = progressQuery();
      queryClientModule.queryClient.setQueryData(queryKey, progressAt(12, '2026-12-19'));
    });

    it('tells a correction, and keeps its record until it is told', async () => {
      answerWith(progressAt(11, '2026-12-20'));
      finish(first, '2026-12-20');
      await flush();
      expect(await corrected()).toBe('session-2026-12-20');
      outboxModule.pruneOutbox(Date.parse('2026-12-25T00:00:00Z'));
      expect(await corrected()).toBe('session-2026-12-20');
      await act(() => {
        outboxModule.noteCorrection(undefined);
      });
      outboxModule.pruneOutbox(Date.parse('2026-12-25T00:00:00Z'));
      expect(outboxModule.readRecords()).toEqual([]);
    });

    it('tells nothing when the server agrees, nor for a repeat of an answer', async () => {
      answerWith(progressAt(13, '2026-12-20'));
      finish(first, '2026-12-20');
      await flush();
      expect(await corrected()).toBeUndefined();
      await act(() => sendModule.syncOutbox());
      expect(await corrected()).toBeUndefined();
    });

    it('tells nothing while another day still waits and the sum stays the same', async () => {
      answerWith(progressAt(13, '2026-12-20'));
      onlineManager.setOnline(false);
      finish(first, '2026-12-20');
      finish(first, '2026-12-21');
      server.credited.set('session-2026-12-21', {
        ...resultFor('session-2026-12-21'),
        progress: progressAt(14, '2026-12-21'),
      });
      await act(() => {
        onlineManager.setOnline(true);
        return sendModule.syncOutbox();
      });
      expect(server.arrivals).toHaveLength(2);
      expect(await corrected()).toBeUndefined();
    });

    it('tells it with the repeat when the first answer was lost and the streak loaded since', async () => {
      const progress = progressAt(11, '2026-12-20');
      server.credited.set('session-2026-12-20', { ...resultFor('session-2026-12-20'), progress });
      answerCompletions(first, 1, refuse('timeout', 0), credit);
      finish(first, '2026-12-20');
      await flush();
      const { queryKey } = progressQuery();
      const later = { ...progress, serverTime: '2099-01-01T00:00:00.000Z' };
      queryClientModule.queryClient.setQueryData(queryKey, later);
      expect(await corrected()).toBeUndefined();
      await act(() => sendModule.retryNow());
      expect(await corrected()).toBe('session-2026-12-20');
    });

    it('is not told to the next player', async () => {
      answerWith(progressAt(11, '2026-12-20'));
      finish(first, '2026-12-20');
      await flush();
      queryClientModule.clearPlayerData();
      await flush();
      expect(await corrected()).toBeUndefined();
    });
  });

  it('never shows the old streak and XP while an answer lands (STK-02, XP-04)', async () => {
    // React renders an outbox change in a microtask, so those stay real.
    jest.useFakeTimers({ now: Date.now(), doNotFake: ['queueMicrotask'] });
    const { queryClient } = queryClientModule;
    queryClient.setQueryData(progressQuery().queryKey, newPlayerProgressFixture);
    let land: (result: CompletionResult) => void = () => undefined;
    answerCompletions(first, 1, () => new Promise((resolve) => (land = resolve)));
    finish(first, '2026-12-20');
    const seen: string[] = [];
    await renderHook(
      () => {
        const { xp, streak } = useOptimisticProgress('2026-12-20') ?? newPlayerProgressFixture;
        seen.push(`${String(xp.total)} XP, ${String(streak.current)} days`);
      },
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(QueryClientProvider, { client: queryClient }, children),
      },
    );
    const result = resultFor('session-2026-12-20');
    const { progress } = result;
    // Outside `act`, which would show only the last of several renders.
    const { IS_REACT_ACT_ENVIRONMENT: was } = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
    land({ ...result, progress: { ...progress, xp: { total: 25, today: 25 } } });
    await jest.advanceTimersByTimeAsync(50);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: was });
    expect([...new Set(seen)]).toEqual(['24 XP, 1 days', '25 XP, 12 days']);
  });

  it("puts the server's progress over a refetch that was already under way", async () => {
    let stale: (progress: Progress) => void = () => undefined;
    const { queryClient } = queryClientModule;
    void queryClient
      .query({
        ...progressQuery(),
        queryFn: () => new Promise<Progress>((resolve) => (stale = resolve)),
      })
      .catch(() => undefined);
    answerCompletions(first, 1, credit);
    finish(first, '2026-12-20');
    await flush();
    await act(() => {
      stale(newPlayerProgressFixture);
    });
    expect(queryClient.getQueryData(progressQuery().queryKey)).toEqual(
      resultFor('session-2026-12-20').progress,
    );
  });
});

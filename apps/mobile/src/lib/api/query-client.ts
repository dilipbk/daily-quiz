import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { hydrate, QueryClient } from '@tanstack/react-query';
import {
  persistQueryClientSubscribe,
  type PersistedClient,
} from '@tanstack/react-query-persist-client';
import * as Application from 'expo-application';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { reportError } from '../reporter';
import { createStore } from '../storage';
import { retryDelayMs, shouldRetry } from './retry';

const keptForMs = 7 * 24 * 60 * 60 * 1000;

// Queries only: a mutation that ran twice could act twice (ADR 0122).
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry, retryDelay: retryDelayMs, gcTime: keptForMs } },
});

/** The persisted `queries`, the `playerId` they belong to, and how many `clears` there were. */
export const cacheStore = createStore('query-cache');

/** The player's finished sessions, until they are sent and their date is over (OFF-03). */
export const outboxStore = createStore('outbox');

/** Today's and tomorrow's dailies, kept as their sessions for offline play (OFF-01). */
export const keptStore = createStore('kept');

/** Each unfinished session's saved progress, by session id (§10.6). */
export const progressStore = createStore('sessions');

/** A daily goal the player picked and the server hasn't confirmed. */
export const goalStore = createStore('goal');

/** The player type, with the date it holds for (ADR 0136). */
export const playerTypeStore = createStore('player-type');

/** The player's own data that a cleared cache keeps and a change of player does not. */
function clearPlayerStores() {
  // Key by key: `clearAll` tells the stores' readers nothing.
  for (const store of [outboxStore, keptStore, progressStore, goalStore, playerTypeStore]) {
    for (const key of store.getAllKeys()) store.remove(key);
  }
}

/** Records the server has not answered yet. */
const unsent = () =>
  outboxStore.getAllKeys().filter((key) => {
    try {
      const { result, refusal } = JSON.parse(outboxStore.getString(key) ?? '') as {
        result?: unknown;
        refusal?: unknown;
      };
      return result === undefined && refusal === undefined;
    } catch {
      return true;
    }
  }).length;

// The shape of an answer can change with the JavaScript bundle, so each bundle starts empty.
const bundle = Updates.updateId ?? Application.nativeBuildVersion ?? '';
const clears = () => cacheStore.getNumber('clears') ?? 0;
// The persister can write what it copied just before a clear. Counting the clears voids that copy.
const buster = () => `${bundle} ${String(clears())}`;

/** Synchronous, so the first render has the data (OFF-07). The library's own restore is not. */
function restore() {
  try {
    const json = cacheStore.getString('queries');
    if (json === undefined) return;
    const saved = JSON.parse(json) as PersistedClient;
    if (saved.buster !== buster()) throw new Error('From another bundle, or before a clear.');
    const queries = saved.clientState.queries
      .filter(({ state }) => {
        const age = Date.now() - state.dataUpdatedAt;
        return age >= 0 && age <= keptForMs;
      })
      // Data whose last refetch failed was saved with that failure. It is as good as any other.
      .map((query) => ({
        ...query,
        state: { ...query.state, status: 'success' as const, error: null },
      }));
    hydrate(queryClient, { queries });
  } catch {
    cacheStore.remove('queries');
  }
}

// shortcut: the web keeps its queries in memory, until play in the browser (V1).
if (Platform.OS !== 'web') {
  restore();
  persistQueryClientSubscribe({
    queryClient,
    get buster() {
      return buster();
    },
    persister: createAsyncStoragePersister({
      key: 'queries',
      storage: {
        getItem: (key) => cacheStore.getString(key),
        setItem: (key, value) => {
          cacheStore.set(key, value);
        },
        removeItem: (key) => {
          cacheStore.remove(key);
        },
      },
    }),
    dehydrateOptions: {
      shouldDehydrateMutation: () => false,
      shouldDehydrateQuery: ({ state, meta }) =>
        state.data !== undefined && meta?.persist !== false,
    },
  });
}

/** Empties every query. The ones on screen load again. */
export function clearQueries() {
  void queryClient.resetQueries();
  cacheStore.set('clears', clears() + 1);
  cacheStore.remove('queries');
}

/** Notes who the device plays as. Another player than the one it kept gets an empty cache. */
export function keepPlayer(playerId: string) {
  const kept = cacheStore.getString('playerId');
  if (kept === playerId) return;
  if (kept !== undefined) {
    // The old player's credential is gone (ADR 0122 d5), so their unsent results can't be sent.
    const count = unsent();
    reportError(
      new Error(
        `The device plays as another player than the one it kept; ${String(count)} result${count === 1 ? '' : 's'} not yet sent dropped.`,
      ),
    );
    clearQueries();
    clearPlayerStores();
  }
  cacheStore.set('playerId', playerId);
}

/** For a change of player that someone asked for: sign-out, account deletion, another scenario. */
export function clearPlayerData() {
  clearQueries();
  clearPlayerStores();
  cacheStore.remove('playerId');
}

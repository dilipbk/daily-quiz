import { endpoints } from '@repo/contracts';
import { createFakeServer, type Scenario } from '@repo/contracts/fake';
import { addDays, localDateOrOffset } from '@repo/game-rules';
import { onlineManager } from '@tanstack/react-query';

import type { Transport } from '../lib/api/http-transport';
import { deviceToday } from '../lib/local-day';
import { createStore } from '../lib/storage';

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    });
  });

// The fake's ledger outlives a killed app, as a real server's would (ADR 0130).
const ledgerStore = createStore('fake-server');
const ledger = {
  get: (key: string) => ledgerStore.getString(key),
  set: (key: string, value: string) => {
    ledgerStore.set(key, value);
  },
};
/** This launch of the app, as each completion that reaches the fake records it. */
const launchId = Math.random().toString(36).slice(2, 10);

/** Empties the fake's ledger: a change of scenario is another server. */
export function resetFakeServer() {
  for (const key of ledgerStore.getAllKeys()) ledgerStore.remove(key);
}

/** The fake server (ADR 0042) where the HTTP transport would be. It waits and fails as a network does. */
export function fakeTransport(scenario?: Scenario): Transport {
  const server = createFakeServer({
    scenario,
    ledger,
    launchId,
    dateBefore: (days) => addDays(deviceToday(), -days),
    // Not corrected by `serverOffsetMs`: the fake's `serverTime` stands still.
    completedOn: ({ completedAt, timeZone, utcOffsetMinutes }) =>
      localDateOrOffset(Date.parse(completedAt), timeZone, utcOffsetMinutes),
  });
  return async ({ endpoint, params, query, body, token, idempotencyKey, ifNoneMatch, signal }) => {
    // Airplane mode on a device is offline for the fake too.
    if (!onlineManager.isOnline()) throw new TypeError('Network request failed');
    if (endpoint.id === endpoints.completeSession.id && server.sendMs > 0)
      await wait(server.sendMs, signal);
    const answer = server.handle(endpoint, {
      params,
      query,
      body,
      token,
      idempotencyKey,
      ifNoneMatch,
    });
    if ('offline' in answer) throw new TypeError('Network request failed');
    if (endpoint.id === endpoints.completeSession.id) {
      const sessionId = String(params?.sessionId);
      const arrival = server.arrivals(sessionId).at(-1);
      // For `adb logcat` when a test kills the app mid-send: fake ids only, no personal data.
      console.log('octoday-fake complete', sessionId, JSON.stringify(arrival));
    }
    if (answer.delayMs !== undefined) await wait(answer.delayMs, signal);
    return answer;
  };
}

/** Each completion of a session that reached the fake, for the dev screen. */
export const fakeArrivals = (sessionId: string) =>
  createFakeServer({ ledger, launchId }).arrivals(sessionId);

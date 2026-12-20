import { createFakeServer, type Scenario } from '@repo/contracts/fake';

import type { Transport } from '../lib/api/http-transport';

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    });
  });

/** The fake server (ADR 0042) where the HTTP transport would be. It waits and fails as a network does. */
export function fakeTransport(scenario?: Scenario): Transport {
  const server = createFakeServer({ scenario });
  return async ({ endpoint, params, query, body, token, ifNoneMatch, signal }) => {
    const answer = server.handle(endpoint, { params, query, body, token, ifNoneMatch });
    if ('offline' in answer) throw new TypeError('Network request failed');
    if (answer.delayMs !== undefined) await wait(answer.delayMs, signal);
    return answer;
  };
}

import { Platform } from 'react-native';

import { env } from '../env';
import { storage } from '../storage';
import { createClient } from './client';
import { secureStore } from './credentials';
import { httpTransport } from './http-transport';
import { clearPlayerData, keepPlayer } from './query-client';

// A `require` in a `__DEV__` branch is cut from a production bundle with its whole module graph.
const mocks = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports, no-restricted-syntax -- an import would ship the fake server
    (require('../../mocks') as typeof import('../../mocks'))
  : undefined;

/** The fake server's scenarios (§19.6). None outside a development build. */
export const scenarios = mocks?.scenarios ?? [];

/** Each completion of a session that reached the fake server (FE-07). None outside a development build. */
export const fakeArrivals = (sessionId: string) => mocks?.fakeArrivals(sessionId) ?? [];

function createApi() {
  const scenario = scenarios.find((name) => name === storage.getString('scenario'));
  const source =
    mocks && scenario
      ? { transport: mocks.fakeTransport(scenario), secrets: mocks.memorySecrets() }
      : {
          transport: httpTransport(env.apiUrl),
          // shortcut: SecureStore has no web build, so the web has no player, until play in the browser (V1).
          secrets: Platform.OS === 'web' ? undefined : secureStore,
        };
  const client = createClient({
    ...source,
    // A sign-in can end after a change of scenario has replaced its client.
    onPlayer: (playerId) => {
      if (client === api) keepPlayer(playerId);
    },
  });
  return client;
}

/** The app's one API client. Read it at each call: a change of scenario replaces it. */
export let api: ReturnType<typeof createClient> = createApi();

/** Development only: answers from a scenario of the fake server, or from the real API without one. */
export function setScenario(scenario: string | undefined) {
  if (scenario === storage.getString('scenario')) return;
  if (scenario === undefined) storage.remove('scenario');
  else storage.set('scenario', scenario);
  mocks?.resetFakeServer();
  api = createApi();
  clearPlayerData();
}

import { expoClient } from '@better-auth/expo/client';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react-native';
import { createAuthClient } from 'better-auth/react';
import { Text } from 'react-native';

import { nodeFetch, startApi } from '../../test-support/real-api';

// The first run of the Better Auth Expo client (this app's pin) against the real API (its own
// pin): a guest's bearer session, as FE-05 will hold it (ADR 0106). Needs Docker, as the API's
// database tests do.

// The real one reads the scheme from the app's manifest, which a Jest run has none of.
jest.mock('expo-linking', () => ({ createURL: (path: string) => `dailyquiz://${path}` }));

let api = '';
let stop = () => Promise.resolve();

beforeAll(async () => {
  ({ url: api, stop } = await startApi());
}, 180_000);

afterAll(async () => {
  await stop();
  // Better Auth's stores (nanostores) unmount a second late, which Jest would call a leak.
  await new Promise((resolve) => setTimeout(resolve, 1100));
});

/** A session token, as the app will keep it in SecureStore. */
let token = '';

function client() {
  const kept = new Map<string, string>();
  return createAuthClient({
    baseURL: api,
    fetchOptions: { customFetchImpl: nodeFetch, auth: { type: 'Bearer', token: () => token } },
    plugins: [
      expoClient({
        scheme: 'dailyquiz',
        // SecureStore's shape, in memory: jest-expo has no native store.
        storage: {
          getItem: (key) => kept.get(key) ?? null,
          setItem: (key, value) => void kept.set(key, value),
          getItemAsync: (key) => Promise.resolve(kept.get(key) ?? null),
          setItemAsync: (key, value) => Promise.resolve(void kept.set(key, value)),
        },
      }),
    ],
  });
}

interface Guest {
  readonly playerId: string;
  readonly session: { readonly token: string };
}

async function guest(pair: { deviceId: string; deviceSecret: string }): Promise<Guest> {
  const response = await nodeFetch(`${api}/auth/guest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(pair),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as Guest;
}

let devices = 0;

/** A credential of the contract's shape; the app will make its own from a secure source. */
function pair() {
  devices += 1;
  return {
    deviceId: `jest-device-${String(devices)}`,
    deviceSecret: 'jest-device-secret-'.repeat(3),
  };
}

describe('the Better Auth Expo client against the API', () => {
  it("SEC-02, ONB-02: reads the guest's session with its bearer token, and the same user after a new session from the device secret", async () => {
    const auth = client();
    const device = pair();
    token = '';
    expect((await auth.getSession()).data).toBeNull();

    const first = await guest(device);
    token = first.session.token;
    const { data } = await auth.getSession();
    expect(data?.session.token).toBe(first.session.token);
    expect(data?.user).toMatchObject({ playerId: first.playerId, isAnonymous: true });

    const second = await guest(device);
    expect(second.session.token).not.toBe(first.session.token);
    token = second.session.token;
    const renewed = await auth.getSession();
    expect(renewed.data?.session.token).toBe(second.session.token);
    expect(renewed.data?.user.id).toBe(data?.user.id);
  });

  it('useSession updates when the token changes (issue #10545)', async () => {
    const auth = client();
    token = '';
    function Who() {
      const { data, isPending } = auth.useSession();
      const playerId = (data?.user as { playerId?: string } | undefined)?.playerId;
      return <Text>{isPending ? 'pending' : (playerId ?? 'nobody')}</Text>;
    }
    await render(<Who />);
    await waitFor(() => {
      expect(screen.getByText('nobody')).toBeOnTheScreen();
    });

    const { playerId, session } = await guest(pair());
    token = session.token;
    auth.$store.notify('$sessionSignal');

    await waitFor(() => {
      expect(screen.getByText(playerId)).toBeOnTheScreen();
    });
  });
});

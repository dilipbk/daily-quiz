import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints, guestRequestSchema } from '@repo/contracts';
import { playerFixture, problemFixtures } from '@repo/contracts/fixtures';
import { dehydrate } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { fakeTransport } from '../../mocks/fake-transport';
import { memorySecrets } from '../../mocks/memory-secrets';
import { reportError } from '../reporter';
import { createClient } from './client';
import { secureStore, type SecretStore } from './credentials';
import type { Transport } from './http-transport';
import { queryClient } from './query-client';

jest.mock('../reporter', () => ({ reportError: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 0,
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

const { getMe } = endpoints;

const credentialIn = async (secrets: SecretStore) =>
  guestRequestSchema.parse(JSON.parse((await secrets.get('device-credential')) ?? 'null'));

/** A client whose store and server write what they did to one list. */
function watched(
  secrets: SecretStore,
  transport: Transport = fakeTransport(),
  onPlayer?: (playerId: string) => void,
) {
  const did: string[] = [];
  const client = createClient({
    onPlayer,
    secrets: {
      ...secrets,
      get: (key) => {
        did.push(`get ${key}`);
        return secrets.get(key);
      },
      set: (key, value) => {
        did.push(`set ${key}`);
        return secrets.set(key, value);
      },
    },
    transport: (request) => {
      did.push(request.endpoint.id);
      return transport(request);
    },
  });
  return { client, did };
}

beforeEach(() => {
  jest.mocked(reportError).mockClear();
});

// Here and not in the test: its timers would hold Jest open after a failure.
afterEach(() => {
  queryClient.clear();
  jest.restoreAllMocks();
});

describe('the device credential (SEC-02, ONB-02, ADR 0122)', () => {
  it('SEC-02: the credential is saved and read back before the server is called', async () => {
    const { client, did } = watched(memorySecrets());
    await client.ensureGuest();
    expect(did).toEqual([
      'get auth-session',
      'get device-credential',
      'set device-credential',
      'get device-credential',
      'auth.guest',
      'set auth-session',
    ]);
  });

  it('SEC-02: the secret is 256 random bits in base64url, and each device makes its own', async () => {
    const stores = [memorySecrets(), memorySecrets()];
    for (const secrets of stores) await watched(secrets).client.ensureGuest();
    const [one, two] = await Promise.all(stores.map(credentialIn));
    expect(one?.deviceSecret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(one?.deviceSecret).not.toBe(two?.deviceSecret);
    expect(one?.deviceId).not.toBe(two?.deviceId);
  });

  it('SEC-02: a read that throws never creates a credential, and the next call tries again', async () => {
    const secrets = memorySecrets();
    const { playerId } = await createClient({ secrets, transport: fakeTransport() }).ensureGuest();
    const kept = await secrets.get('device-credential');
    let locked = true;
    const { client, did } = watched({
      ...secrets,
      get: (key) => (locked ? Promise.reject(new Error('locked')) : secrets.get(key)),
    });

    await expect(client.call(getMe, {})).rejects.toMatchObject({
      code: 'secure_store_unavailable',
    });
    expect(did).toEqual(['get auth-session', 'get device-credential']);

    locked = false;
    await expect(client.ensureGuest()).resolves.toEqual({ playerId });
    expect(await secrets.get('device-credential')).toBe(kept);
  });

  it('SEC-02: a saved value that is not a credential is never replaced', async () => {
    const secrets = memorySecrets();
    for (const broken of ['{"deviceId":"half', '{"deviceId":"no-secret"}', '']) {
      await secrets.set('device-credential', broken);
      const { client, did } = watched(secrets);
      await expect(client.ensureGuest()).rejects.toMatchObject({
        code: 'secure_store_unavailable',
      });
      expect(did).toEqual(['get auth-session', 'get device-credential']);
    }
  });

  it('SEC-02: a write that fails, or is not there when read back, never calls the server', async () => {
    const failing = { ...memorySecrets(), set: () => Promise.reject(new Error('full')) };
    const forgetful = { ...memorySecrets(), set: () => Promise.resolve() };
    for (const secrets of [failing, forgetful]) {
      const { client, did } = watched(secrets);
      await expect(client.ensureGuest()).rejects.toMatchObject({
        code: 'secure_store_unavailable',
      });
      expect(did).not.toContain('auth.guest');
    }
  });

  it('a bug in making the credential shows as itself, not as a store that failed', async () => {
    const bug = new TypeError('getRandomValues is not a function');
    jest.spyOn(Crypto, 'getRandomValues').mockImplementation(() => {
      throw bug;
    });
    const { client, did } = watched(memorySecrets());
    await expect(client.ensureGuest()).rejects.toBe(bug);
    expect(did).toEqual(['get auth-session', 'get device-credential']);
  });

  it('SEC-02: two callers at once make one credential and one guest', async () => {
    const { client, did } = watched(memorySecrets());
    const [one, two] = await Promise.all([client.ensureGuest(), client.ensureGuest()]);
    expect(one).toEqual(two);
    expect(did.filter((step) => step === 'set device-credential')).toHaveLength(1);
    expect(did.filter((step) => step === 'auth.guest')).toHaveLength(1);
  });

  it('ONB-02: a first launch offline keeps its credential for the next try', async () => {
    const secrets = memorySecrets();
    await expect(
      watched(secrets, fakeTransport('offline')).client.ensureGuest(),
    ).rejects.toMatchObject({ code: 'network_error' });
    const made = await secrets.get('device-credential');
    expect(made).not.toBeNull();
    await watched(secrets).client.ensureGuest();
    expect(await secrets.get('device-credential')).toBe(made);
  });

  it('SEC-02: a refused credential is reported once, however often it is refused', async () => {
    const refusing: Transport = () =>
      Promise.resolve({ status: 401, body: problemFixtures.device_credential_invalid });
    const { client } = watched(memorySecrets(), refusing);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(client.ensureGuest()).rejects.toMatchObject({
        code: 'device_credential_invalid',
      });
    }
    expect(reportError).toHaveBeenCalledTimes(1);
  });
});

describe('the auth session (SEC-02)', () => {
  it('a second 401 after renewal is returned, not looped', async () => {
    const { client, did } = watched(memorySecrets(), fakeTransport('sessionExpired'));
    await expect(client.call(getMe, {})).rejects.toMatchObject({ code: 'unauthenticated' });
    expect(did.filter((step) => step === 'auth.guest')).toHaveLength(2);
    expect(did.filter((step) => step === 'me.get')).toHaveLength(2);
  });

  it('SEC-02: a token refused after its renewal is not used again', async () => {
    const server = fakeTransport('sessionExpired');
    const tokens: unknown[] = [];
    const { client } = watched(memorySecrets(), (request) => {
      if (request.endpoint === getMe) tokens.push(request.token);
      return server(request);
    });
    for (let call = 0; call < 2; call += 1) {
      await expect(client.call(getMe, {})).rejects.toMatchObject({ code: 'unauthenticated' });
    }
    expect(tokens).toHaveLength(4);
    expect(new Set(tokens).size).toBe(4);
  });

  it('SEC-02: a refused token is not used again, though its renewal failed', async () => {
    const secrets = memorySecrets();
    const server = fakeTransport();
    await createClient({ secrets, transport: server }).ensureGuest();
    await secrets.set('auth-session', JSON.stringify({ playerId: 'player-0001', token: 'dead' }));
    let online = false;
    const { client, did } = watched(secrets, (request) =>
      request.endpoint === getMe || online ? server(request) : Promise.reject(new Error('offline')),
    );
    await expect(client.call(getMe, {})).rejects.toMatchObject({ code: 'network_error' });

    online = true;
    did.length = 0;
    await expect(client.call(getMe, {})).resolves.toMatchObject({ playerId: 'player-0001' });
    expect(did.filter((step) => !/^[gs]et /.test(step))).toEqual(['auth.guest', 'me.get']);
  });

  it('SEC-02: a 401 that arrives after the renewal takes its token, with no second one', async () => {
    const secrets = memorySecrets();
    const server = fakeTransport();
    await createClient({ secrets, transport: server }).ensureGuest();
    await secrets.set('auth-session', JSON.stringify({ playerId: 'player-0001', token: 'dead' }));
    let releaseLate: () => void = () => undefined;
    const late = new Promise<void>((resolve) => {
      releaseLate = resolve;
    });
    let calls = 0;
    const { client, did } = watched(secrets, async (request) => {
      if (request.endpoint === getMe && (calls += 1) === 1) await late;
      return server(request);
    });
    const slow = client.call(getMe, {});
    await client.call(getMe, {});
    releaseLate();
    await expect(slow).resolves.toMatchObject({ playerId: 'player-0001' });
    expect(did.filter((step) => step === 'auth.guest')).toHaveLength(1);
  });

  it('a call aborted already makes no guest', async () => {
    const { client, did } = watched(memorySecrets());
    const controller = new AbortController();
    controller.abort();
    await expect(client.call(getMe, {}, { signal: controller.signal })).rejects.toMatchObject({
      code: 'aborted',
    });
    expect(did).toEqual([]);
  });

  it('a 401 that is not the API asking for a sign-in renews nothing', async () => {
    const proxy: Transport = (request) =>
      request.endpoint === getMe
        ? Promise.resolve({ status: 401, body: undefined })
        : fakeTransport()(request);
    const { client, did } = watched(memorySecrets(), proxy);
    await expect(client.call(getMe, {})).rejects.toMatchObject({ status: 401 });
    expect(did.filter((step) => step === 'auth.guest')).toHaveLength(1);
  });

  it('says who the device plays as, from a kept session and from a renewed one', async () => {
    const secrets = memorySecrets();
    const onPlayer = jest.fn();
    const { playerId } = await watched(secrets, fakeTransport(), onPlayer).client.ensureGuest();
    await watched(secrets, fakeTransport('offline'), onPlayer).client.ensureGuest();
    expect(onPlayer.mock.calls).toEqual([[playerId], [playerId]]);
  });

  it('forget drops the session and keeps the guest, or drops both', async () => {
    const secrets = memorySecrets();
    const { client } = watched(secrets);
    const first = await client.ensureGuest();

    await client.forget({ guest: false });
    expect(await secrets.get('auth-session')).toBeNull();
    await expect(client.ensureGuest()).resolves.toEqual(first);

    await client.forget({ guest: true });
    expect(await secrets.get('device-credential')).toBeNull();
    await expect(client.ensureGuest()).resolves.not.toEqual(first);
  });

  it.each([{ guest: true }, { guest: false }])(
    'SEC-02: what starts while forget(%o) runs never brings the old session back',
    async (what) => {
      const secrets = memorySecrets();
      const server = fakeTransport();
      const { client } = watched(secrets, server);
      const { playerId } = await client.ensureGuest();
      const old = await secrets.get('auth-session');

      const forgotten = client.forget(what);
      const during = client.ensureGuest();
      await forgotten;
      const after = await client.ensureGuest();

      expect(await during).toEqual(after);
      expect(after.playerId === playerId).toBe(!what.guest);
      expect(await secrets.get('auth-session')).not.toBe(old);
      // What is kept is what the client plays as.
      await expect(watched(secrets, server).client.ensureGuest()).resolves.toEqual(after);
    },
  );

  it('SEC-02: a renewal in flight when the guest is forgotten does not outlive it', async () => {
    const secrets = memorySecrets();
    const server = fakeTransport();
    await watched(secrets, server).client.ensureGuest();
    await secrets.remove('auth-session');
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let calls = 0;
    const { client } = watched(secrets, async (request) => {
      if ((calls += 1) === 1) await held;
      return server(request);
    });
    const renewal = client.ensureGuest();
    const forgotten = client.forget({ guest: true });
    answer();
    await forgotten;
    expect(await secrets.get('auth-session')).toBeNull();
    expect(await secrets.get('device-credential')).toBeNull();
    await expect(client.ensureGuest()).resolves.not.toEqual(await renewal);
  });

  it('SEC-02: when the second delete fails, forget says so and the old guest is still gone', async () => {
    const secrets = memorySecrets();
    let deletes = 0;
    const { client } = watched({
      ...secrets,
      remove: (key) =>
        (deletes += 1) === 2 ? Promise.reject(new Error('locked')) : secrets.remove(key),
    });
    const { playerId } = await client.ensureGuest();
    await expect(client.forget({ guest: true })).rejects.toMatchObject({
      code: 'secure_store_unavailable',
    });
    await expect(client.ensureGuest()).resolves.not.toEqual({ playerId });
  });

  it('a token that cannot be read or saved costs a guest call, not the player', async () => {
    const secrets = memorySecrets();
    const broken: SecretStore = {
      ...secrets,
      get: (key) =>
        key === 'auth-session' ? Promise.reject(new Error('unreadable')) : secrets.get(key),
      set: (key, value) =>
        key === 'auth-session' ? Promise.reject(new Error('full')) : secrets.set(key, value),
    };
    const { client, did } = watched(broken);
    await client.call(getMe, {});
    await client.call(getMe, {});
    expect(did.filter((step) => step === 'auth.guest')).toHaveLength(1);
  });
});

describe('where the secrets go (SEC-02)', () => {
  it.each([
    ['device-credential', 'moves to a new iPhone', SecureStore.AFTER_FIRST_UNLOCK],
    ['auth-session', 'stays', SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY],
  ])('SEC-02: SecureStore keeps the %s, which %s', async (key, _, keychainAccessible) => {
    await secureStore.set(key, 'value');
    await secureStore.get(key);
    await secureStore.remove(key);
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(key, 'value', { keychainAccessible });
    expect(SecureStore.getItemAsync).toHaveBeenLastCalledWith(key, { keychainAccessible });
    expect(SecureStore.deleteItemAsync).toHaveBeenLastCalledWith(key, { keychainAccessible });
  });

  it('SEC-02: no error, report, log line or cached query holds the secret or the token', async () => {
    const levels = ['log', 'info', 'warn', 'error', 'debug'] as const;
    const spies = levels.map((level) =>
      jest.spyOn(console, level).mockImplementation(() => undefined),
    );
    const secrets = memorySecrets();
    const errors: unknown[] = [];
    const fake = fakeTransport();

    // Each server fails in its own way, and puts what it was sent into its answer or its failure.
    const servers: Transport[] = [
      fake,
      ({ body, token }) => Promise.reject(new Error(JSON.stringify({ body, token }))),
      ({ body, token }) => Promise.resolve({ status: 200, body: { body, token } }),
      ({ body, token }) =>
        Promise.resolve({
          status: 401,
          body: {
            ...problemFixtures.device_credential_invalid,
            title: `refused ${String(token)}`,
            detail: JSON.stringify(body),
          },
        }),
      ({ body, token }) =>
        Promise.resolve({
          status: 400,
          body: {
            ...problemFixtures.invalid_request,
            detail: JSON.stringify({ body, token }),
            issues: [{ path: ['deviceSecret'], message: JSON.stringify(body) }],
          },
        }),
    ];
    await createClient({ secrets, transport: fake }).ensureGuest();
    const session = (await secrets.get('auth-session')) ?? '';
    const { token } = JSON.parse(session) as { token: string };
    for (const transport of servers) {
      // With a token each server is sent the token, and without one the secret.
      for (const kept of [session, '{}']) {
        await secrets.set('auth-session', kept);
        const client = createClient({ secrets, transport });
        const query = {
          queryKey: [getMe.id],
          queryFn: () => client.call(getMe, {}),
          retryDelay: 0, // The real delays add up to 6 s, over Jest's limit.
        };
        await queryClient.query(query).catch((error: unknown) => errors.push(error));
      }
    }
    const broken = { ...secrets, get: () => Promise.resolve('{"deviceSecret": oops') };
    await createClient({ secrets: broken, transport: fake })
      .ensureGuest()
      .catch((error: unknown) => errors.push(error));

    const { deviceSecret } = await credentialIn(secrets);
    const text = (value: unknown): string =>
      value instanceof Error
        ? [
            value.message,
            value.stack,
            text(value.cause),
            JSON.stringify(Object.entries(value)),
          ].join()
        : JSON.stringify(value);
    const cached = JSON.stringify([
      dehydrate(queryClient, { shouldDehydrateQuery: () => true }),
      queryClient
        .getQueryCache()
        .getAll()
        .map(({ state }) => state),
    ]);
    const seen = [
      ...errors.map(text),
      ...jest.mocked(reportError).mock.calls.flat().map(text),
      ...spies.flatMap((spy) => spy.mock.calls.flat().map(text)),
      cached,
    ].join('\n');

    expect(errors).toHaveLength(9);
    expect(reportError).toHaveBeenCalled();
    expect(cached).toContain(playerFixture.playerId);
    for (const secret of [deviceSecret, token]) expect(seen).not.toContain(secret);
    expect(seen).not.toContain('oops');
  });
});

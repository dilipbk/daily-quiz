import { guestRequestSchema, type GuestRequest, type GuestResponse } from '@repo/contracts';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as z from 'zod';

import { reportError } from '../reporter';
import { ApiError } from './api-error';

/** Where the device keeps its secrets. `get` answers `null` only when nothing is stored. */
export interface SecretStore {
  readonly get: (key: string) => Promise<string | null>;
  readonly set: (key: string, value: string) => Promise<void>;
}

// Readable while the phone is locked, and never carried to another device (ADR 0073).
const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export const secureStore: SecretStore = {
  get: (key) => SecureStore.getItemAsync(key, options),
  set: (key, value) => SecureStore.setItemAsync(key, value, options),
};

const credentialKey = 'device-credential';
const sessionKey = 'auth-session';

const authSessionSchema = z.object({ playerId: z.string(), token: z.string() });
type AuthSession = z.infer<typeof authSessionSchema>;

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

/** Runs a step on the store. Its failure loses its cause: a JSON error quotes what it read. */
async function onStore<T>(step: () => Promise<T>): Promise<T> {
  try {
    return await step();
  } catch {
    throw new ApiError('secure_store_unavailable', 'secure_store_unavailable');
  }
}

/**
 * The device credential, made at the first call. Any doubt about what is stored is an error,
 * never a reason to make another: that would orphan the player (ADR 0122).
 */
async function deviceCredential(store: SecretStore): Promise<GuestRequest> {
  const saved = await onStore(async () => {
    const json = await store.get(credentialKey);
    return json === null ? undefined : guestRequestSchema.parse(JSON.parse(json));
  });
  if (saved) return saved;
  const made = {
    deviceId: Crypto.randomUUID(),
    // Not `getRandomBytes`: in a development build it can fall back to Math.random.
    deviceSecret: base64url(Crypto.getRandomValues(new Uint8Array(32))),
  };
  await onStore(async () => {
    const json = JSON.stringify(made);
    await store.set(credentialKey, json);
    if ((await store.get(credentialKey)) !== json) throw new Error('The write did not last.');
  });
  return made;
}

/** The kept auth session. One that can't be read costs a renewal, so it counts as none. */
async function keptSession(store: SecretStore): Promise<AuthSession | undefined> {
  try {
    return authSessionSchema.parse(JSON.parse((await store.get(sessionKey)) ?? 'null'));
  } catch {
    return undefined;
  }
}

/**
 * The player's auth session: the kept one, or a new one that `signIn` starts from the device
 * credential.
 */
export function createAuthSession(
  store: SecretStore,
  signIn: (credential: GuestRequest) => Promise<GuestResponse>,
) {
  let current: AuthSession | undefined;
  let starting: Promise<AuthSession> | undefined;
  let refused = false;
  let reported = false;

  async function renew(): Promise<AuthSession> {
    const credential = await deviceCredential(store);
    const { playerId, session } = await signIn(credential).catch((error: unknown) => {
      if (!reported && error instanceof ApiError && error.code === 'device_credential_invalid') {
        reported = true;
        reportError(error);
      }
      throw error;
    });
    const renewed = { playerId, token: session.token };
    // Unsaved, it costs one more guest call at the next launch.
    await store.set(sessionKey, JSON.stringify(renewed)).catch(() => undefined);
    return renewed;
  }

  async function start(): Promise<AuthSession> {
    // Once a token is refused, the kept one is it or an older one.
    current = (refused ? undefined : await keptSession(store)) ?? (await renew());
    return current;
  }

  return {
    /** Every caller waits on the same start. A failed one is dropped, so the next call tries again. */
    async get(): Promise<AuthSession> {
      if (current) return current;
      starting ??= start().finally(() => {
        starting = undefined;
      });
      return starting;
    },
    /** Drops the session whose token the API refused, unless a newer one has replaced it. */
    refuse(token: string) {
      refused = true;
      if (current?.token === token) current = undefined;
    },
  };
}

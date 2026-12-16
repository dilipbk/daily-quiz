import type { SecretStore } from '../lib/api/credentials';

/** A secret store that dies with the process, for tests and for the fake server's guests. */
export function memorySecrets(): SecretStore {
  const kept = new Map<string, string>();
  return {
    get: (key) => Promise.resolve(kept.get(key) ?? null),
    set: (key, value) => Promise.resolve(void kept.set(key, value)),
    remove: (key) => Promise.resolve(void kept.delete(key)),
  };
}

import { useMMKVString } from 'react-native-mmkv';
import { ZodError } from 'zod';

import { reportError } from '../reporter';
import { storage } from '../storage';
import { fetchConfigCore } from './fetch-config';

// Flags and kill switches come from `GET /config`, which works with analytics consent off
// (ADR 0047). Compiled-in defaults: a feature flag is off, a kill switch is on.
export const flagDefaults = { explore: false } as const;
export type FlagName = keyof typeof flagDefaults;

const parse = (json: string | undefined): Partial<Record<string, boolean>> => {
  try {
    return json ? (JSON.parse(json) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
};

/** Defaults, then the last good remote flags, then a developer's override. */
export const resolveFlag = (name: FlagName, remote?: string, overrides?: string): boolean =>
  parse(overrides)[name] ?? parse(remote)[name] ?? flagDefaults[name];

// Overrides exist for development builds only.
const overridesIn = (json: string | undefined) => (__DEV__ ? json : undefined);

export const getFlag = (name: FlagName) =>
  resolveFlag(name, storage.getString('flags'), overridesIn(storage.getString('flagOverrides')));

export function useFlag(name: FlagName): boolean {
  const [remote] = useMMKVString('flags', storage);
  const [overrides] = useMMKVString('flagOverrides', storage);
  return resolveFlag(name, remote, overridesIn(overrides));
}

let inFlight: Promise<void> | undefined;

/** Fetches the flags and stores them. On any failure the last good flags stay. */
export function refreshFlags(apiUrl: string): Promise<void> {
  inFlight ??= fetchConfigCore(apiUrl, storage.getString('configEtag'))
    .then((result) => {
      if (!result) return;
      storage.set('flags', JSON.stringify(result.core.flags));
      if (result.etag) storage.set('configEtag', result.etag);
      else storage.remove('configEtag');
    })
    .catch((error: unknown) => {
      // Offline and slow are normal; a config that doesn't parse is ours to hear about.
      if (error instanceof ZodError) reportError(error);
    })
    .finally(() => {
      inFlight = undefined;
    });
  return inFlight;
}

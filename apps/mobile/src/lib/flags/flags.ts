import { configCoreSchema, endpoints, gameRulesSchema } from '@repo/contracts';
import { useMMKVString } from 'react-native-mmkv';
import * as z from 'zod';

import { api } from '../api';
import { storage } from '../storage';

// Flags and kill switches come from `GET /config`, which works with analytics consent off
// (ADR 0047). Compiled-in defaults: a feature flag is off, a kill switch is on.
export const flagDefaults = { explore: false, globalDaily: false } as const;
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

// The core, and the game rules when this build can read them: the outbox caps offline XP by them.
const configSchema = configCoreSchema.extend({
  tunables: z.object({ gameRules: gameRulesSchema }).optional().catch(undefined),
});

let inFlight: Promise<void> | undefined;

/** Fetches the flags and stores them. On any failure the last good flags stay. */
export function refreshFlags(): Promise<void> {
  inFlight ??= api
    .callIfChanged(endpoints.getConfig, {}, storage.getString('configEtag'), {
      // The core only, so the flags parse when a newer server sends tunables this build can't read.
      schema: configSchema,
      timeoutMs: 5000,
    })
    .then((config) => {
      if (!config) return;
      storage.set('flags', JSON.stringify(config.body.flags));
      const rules = config.body.tunables?.gameRules;
      if (rules) storage.set('gameRules', JSON.stringify(rules));
      if (config.etag) storage.set('configEtag', config.etag);
      else storage.remove('configEtag');
    })
    // Offline and slow are normal, and the client reports a config that doesn't parse.
    .catch(() => undefined)
    .finally(() => {
      inFlight = undefined;
    });
  return inFlight;
}

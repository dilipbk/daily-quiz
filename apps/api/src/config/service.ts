import { createHash } from 'node:crypto';
import { configSchema } from '@repo/contracts';
import type { Config } from '@repo/contracts';
import * as z from 'zod';
import { ConfigError } from '../env.ts';
import type { ConfigValues } from './values.ts';

export interface ConfigService {
  /** `cfg-` and 32 hex characters; the ETag of every body (ADR 0088). */
  readonly version: string;
  body(nowMs: number): Config;
}

const valuesSchema = configSchema.omit({ version: true, serverTime: true });

/** Keys by UTF-16 code unit, which no locale changes. */
function byKey([a]: readonly [string, unknown], [b]: readonly [string, unknown]): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * JSON with every object's keys sorted, so equal values give equal text whatever their order. As
 * in JSON.stringify, an undefined member is left out and an undefined item is null; undefined
 * itself is null too, so there is always a text.
 */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item: unknown) => canonicalJson(item)).join(',')}]`;
  }
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(byKey)
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`);
    return `{${entries.join(',')}}`;
  }
  // JSON.stringify gives no text for these, whatever its type says.
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol') {
    return 'null';
  }
  return JSON.stringify(value);
}

/**
 * A hash of the values: it changes exactly when one does, and two machines on one commit agree
 * (ADR 0088).
 */
export function versionOf(values: ConfigValues): string {
  const digest = createHash('sha256').update(canonicalJson(values)).digest('hex');
  return `cfg-${digest.slice(0, 32)}`;
}

/**
 * The values are parsed with the contract once, here, so a constant it refuses stops the process
 * at start rather than failing a player's request (ADR 0088).
 */
export function createConfigService(values: ConfigValues): ConfigService {
  const result = valuesSchema.safeParse(values);
  if (!result.success) {
    throw new ConfigError(
      `The config values break the contract:\n${z.prettifyError(result.error)}`,
    );
  }
  // The version is the hash of what is served, after the contract has parsed it.
  const served = result.data;
  const version = versionOf(served);
  return {
    version,
    body: (nowMs) => ({ version, serverTime: new Date(nowMs).toISOString(), ...served }),
  };
}

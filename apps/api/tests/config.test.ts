import { configCoreSchema, configSchema } from '@repo/contracts';
import type { Config } from '@repo/contracts';
import { DEFAULT_GAME_RULES } from '@repo/game-rules';
import { specMvpTunables, specScoringConfig, specTimingConfig } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import type { AppOptions } from '../src/app.ts';
import { canonicalJson, createConfigService, versionOf } from '../src/config/service.ts';
import { defaultConfigValues } from '../src/config/values.ts';
import type { ConfigValues } from '../src/config/values.ts';
import { ConfigError } from '../src/env.ts';
import { problemIn } from './support.ts';

/** 2026-12-02T10:11:12.345Z: the clock these apps read. */
const CLOCK = Date.UTC(2026, 11, 2, 10, 11, 12, 345);
const DAY_MS = 86_400_000;
const ADDRESS_MAX = 300;

/** The real app, as `main.ts` builds it, on a fixed clock. */
function configApp(options: Partial<AppOptions> = {}) {
  return createApp({ commit: 'abc1234', now: () => CLOCK, ...options });
}

/** What @hono/node-server gives a request beside it: the socket it came in on. */
function from(address: string) {
  return { incoming: { socket: { remoteAddress: address } } };
}

async function configOf(response: Response): Promise<Config> {
  expect(response.status).toBe(200);
  return (await response.json()) as Config;
}

/** The same value with every object's keys written in the reverse order. */
function reordered<T>(value: T): T {
  if (Array.isArray(value) || typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).reverse();
  return Object.fromEntries(entries.map(([key, item]) => [key, reordered(item)])) as T;
}

describe('GET /config (ADM-04, ADR 0088)', () => {
  it('GET /config parses with contracts and comes back unchanged (ADM-04, §19.2)', async () => {
    const response = await configApp().request('/config');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/^application\/json/);
    const body: unknown = await response.json();
    const config = configSchema.parse(body);
    expect(config).toStrictEqual(body);
    // What an app falls back to when the tunables won't parse (contracts, configCoreSchema).
    const core = configCoreSchema.parse(body);
    expect(core).not.toHaveProperty('tunables');
    expect({ ...core, tunables: config.tunables }).toStrictEqual(body);
  });

  it("serverTime is the server's clock, to the millisecond, in UTC", async () => {
    const config = await configOf(await configApp().request('/config'));

    expect(config.serverTime).toBe('2026-12-02T10:11:12.345Z');
  });

  it('the ETag is W/"<version>" and Cache-Control is no-cache', async () => {
    const response = await configApp().request('/config');
    const { version } = await configOf(response);

    expect(version).toMatch(/^cfg-[0-9a-f]{32}$/);
    expect(response.headers.get('etag')).toBe(`W/"${version}"`);
    expect(response.headers.get('cache-control')).toBe('no-cache');
  });

  it('a matching If-None-Match answers 304 with no body and the same ETag (§19.2)', async () => {
    const app = configApp();
    const first = await app.request('/config');
    const etag = first.headers.get('etag') ?? '';
    const { version } = await configOf(first);
    expect(etag).toBe(`W/"${version}"`);

    // The header echoed, and a tag an app builds from the body's version.
    for (const ifNoneMatch of [etag, `"${version}"`]) {
      const response = await app.request('/config', { headers: { 'If-None-Match': ifNoneMatch } });

      expect(response.status, ifNoneMatch).toBe(304);
      expect(await response.text(), ifNoneMatch).toBe('');
      expect(response.headers.get('etag'), ifNoneMatch).toBe(etag);
      expect(response.headers.get('cache-control'), ifNoneMatch).toBe('no-cache');
    }
  });

  it('HEAD /config answers 200 with no body, and the ETag and Cache-Control of GET', async () => {
    const app = configApp();
    const etag = (await app.request('/config')).headers.get('etag');

    const response = await app.request('/config', { method: 'HEAD' });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
    expect(etag).toMatch(/^W\/"cfg-[0-9a-f]{32}"$/);
    expect(response.headers.get('etag')).toBe(etag);
    expect(response.headers.get('cache-control')).toBe('no-cache');
    expect(response.headers.get('content-type')).toMatch(/^application\/json/);
  });

  it('HEAD /config with a matching If-None-Match answers 304 with no body and the same ETag', async () => {
    const app = configApp();
    const etag = (await app.request('/config')).headers.get('etag') ?? '';

    const response = await app.request('/config', {
      method: 'HEAD',
      headers: { 'If-None-Match': etag },
    });

    expect(response.status).toBe(304);
    expect(await response.text()).toBe('');
    expect(response.headers.get('etag')).toBe(etag);
    expect(response.headers.get('cache-control')).toBe('no-cache');
  });

  it('a different If-None-Match answers 200', async () => {
    const app = configApp();
    const stale = 'W/"cfg-00000000000000000000000000000000"';

    const response = await app.request('/config', { headers: { 'If-None-Match': stale } });

    const config = await configOf(response);
    expect(configSchema.parse(config)).toStrictEqual(config);
    expect(response.headers.get('etag')).toBe(`W/"${config.version}"`);
  });

  it('the version is the same on every request and on a second app', async () => {
    const first = configApp();
    const second = configApp({ now: () => CLOCK + 1 });
    const versions: string[] = [];
    const etags: (string | null)[] = [];

    for (const app of [first, first, second, second]) {
      const response = await app.request('/config');
      etags.push(response.headers.get('etag'));
      versions.push((await configOf(response)).version);
    }

    expect(new Set(versions)).toStrictEqual(new Set([versionOf(defaultConfigValues)]));
    expect(new Set(etags)).toStrictEqual(new Set([`W/"${versionOf(defaultConfigValues)}"`]));
  });

  it('the version changes when a flag, a tunable or minAppVersion changes, and not when keys are written in another order', () => {
    const values = defaultConfigValues;
    const { tunables } = values;
    const { scoring, gameRules } = tunables;
    const version = createConfigService(values).version;
    const changed: Readonly<Record<string, ConfigValues>> = {
      'a flag': { ...values, flags: { new_feature: true } },
      'a tunable': {
        ...values,
        tunables: { ...tunables, scoring: { ...scoring, comboCap: scoring.comboCap + 1 } },
      },
      'a game rule': {
        ...values,
        tunables: {
          ...tunables,
          gameRules: { ...gameRules, levels: { stepXp: gameRules.levels.stepXp + 1 } },
        },
      },
      minAppVersion: { ...values, minAppVersion: { ...values.minAppVersion, ios: '1.0.0' } },
    };

    for (const [what, other] of Object.entries(changed)) {
      expect(createConfigService(other).version, what).not.toBe(version);
    }

    const shuffled = reordered(values);
    expect(JSON.stringify(shuffled)).not.toBe(JSON.stringify(values));
    expect(createConfigService(shuffled).version).toBe(version);
  });

  it('canonical JSON sorts the keys of every object and keeps the order of arrays', () => {
    expect(canonicalJson({ b: [2, { d: 1, c: null }], a: 'x', aa: true })).toBe(
      '{"a":"x","aa":true,"b":[2,{"c":null,"d":1}]}',
    );
    expect(canonicalJson({ b: 1, a: 2 })).toBe(canonicalJson({ a: 2, b: 1 }));
  });

  it('canonical JSON leaves out an undefined member, writes an undefined item as null, and undefined as null', () => {
    expect(canonicalJson({ b: undefined, a: 1 })).toBe('{"a":1}');
    expect(canonicalJson([1, undefined, 2])).toBe('[1,null,2]');
    // JSON.stringify gives no text at all for undefined; canonical JSON always gives one.
    expect(canonicalJson(undefined)).toBe('null');
    expect(canonicalJson(Symbol('s'))).toBe('null');
    expect(canonicalJson({ a: [undefined], b: undefined })).toBe(
      JSON.stringify({ a: [undefined], b: undefined }),
    );
  });

  it("the tunables are the engine's and the game rules' own defaults", async () => {
    const config = await configOf(await configApp().request('/config'));

    expect(config.tunables).toStrictEqual({
      scoring: specScoringConfig,
      timing: specTimingConfig,
      questionTypes: specMvpTunables,
      gameRules: DEFAULT_GAME_RULES,
    });
  });

  it('minAppVersion forces nobody (0.0.0), and Explore is off until FE-14 turns it on', async () => {
    const config = await configOf(await configApp().request('/config'));

    expect(config.minAppVersion).toStrictEqual({ ios: '0.0.0', android: '0.0.0' });
    expect(config.updateUrl).toStrictEqual({});
    expect(config.flags).toStrictEqual({ explore: false });
  });

  it('the body holds nothing about daily sets (ADR 0024, S13)', async () => {
    const config = await configOf(await configApp().request('/config'));

    // S13 names every key /config carries; daily-set metadata is not one of them.
    expect(Object.keys(config).sort()).toStrictEqual([
      'flags',
      'minAppVersion',
      'serverTime',
      'tunables',
      'updateUrl',
      'version',
    ]);
    expect(Object.keys(config.tunables).sort()).toStrictEqual([
      'gameRules',
      'questionTypes',
      'scoring',
      'timing',
    ]);
  });

  it('values the contract refuses stop createConfigService', () => {
    const refused: ConfigValues = { ...defaultConfigValues, flags: { 'Bad-Flag': true } };

    expect(() => createConfigService(refused)).toThrow(ConfigError);
    expect(() => createConfigService(refused)).toThrow(/flags/);
    // The app parses its values as it is built, so the process stops before it listens.
    expect(() => createApp({ commit: 'abc1234', configValues: refused })).toThrow(ConfigError);
  });

  it('request 301 from one address answers 429 with Retry-After (§19.2)', async () => {
    const app = configApp();
    const get = () => Promise.resolve(app.request('/config', {}, from('203.0.113.7')));

    const statuses: number[] = [];
    for (let index = 0; index < ADDRESS_MAX; index += 1) statuses.push((await get()).status);
    expect(statuses).toStrictEqual(Array<number>(ADDRESS_MAX).fill(200));

    const refused = await get();
    expect(refused.status).toBe(429);
    // The minute's window ends at 10:12:00.000, 47.655 s after the clock.
    expect(refused.headers.get('retry-after')).toBe('48');
    expect((await problemIn(refused)).code).toBe('rate_limited');
  });

  it('the ETag is the same after the clock advances a day, and still answers 304', async () => {
    let now = CLOCK;
    const app = configApp({ now: () => now });
    const first = await app.request('/config');
    const etag = first.headers.get('etag') ?? '';
    const { version } = await configOf(first);

    now += DAY_MS;
    const later = await app.request('/config');
    const config = await configOf(later);
    const revalidated = await app.request('/config', { headers: { 'If-None-Match': etag } });

    expect(config.serverTime).toBe('2026-12-03T10:11:12.345Z');
    expect(config.version).toBe(version);
    expect(later.headers.get('etag')).toBe(etag);
    expect(revalidated.status).toBe(304);
    expect(revalidated.headers.get('etag')).toBe(etag);
  });

  it('a dependency given as undefined keeps its default', async () => {
    const app = createApp({ commit: 'abc1234', now: undefined, logger: undefined });

    const response = await app.request('/config');

    expect(response.status).toBe(200);
  });

  it('given resolvePrincipal: undefined, a player route still answers 401 unauthenticated', async () => {
    const app = configApp({ resolvePrincipal: undefined });

    const response = await app.request('/me');

    expect(response.status).toBe(401);
    expect((await problemIn(response)).code).toBe('unauthenticated');
  });

  it('given rateLimitStore: undefined, request 301 from one address still answers 429', async () => {
    const app = configApp({ rateLimitStore: undefined });
    const get = () => Promise.resolve(app.request('/config', {}, from('203.0.113.7')));

    const statuses: number[] = [];
    for (let index = 0; index < ADDRESS_MAX; index += 1) statuses.push((await get()).status);
    const refused = await get();

    expect(statuses).toStrictEqual(Array<number>(ADDRESS_MAX).fill(200));
    expect(refused.status).toBe(429);
    expect((await problemIn(refused)).code).toBe('rate_limited');
  });
});

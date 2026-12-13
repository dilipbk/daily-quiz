import { inspect } from 'node:util';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import type { ApiEnv, AppDeps } from '../src/app.ts';
import type { Principal, ResolvePrincipal } from '../src/http/access.ts';
import { announceClientAddress, clientAddressOf } from '../src/http/client-address.ts';
import type { Handlers } from '../src/http/route.ts';
import { createLogger } from '../src/observability/log.ts';
import type { ErrorReporter } from '../src/observability/reporter.ts';
import { callerOf } from '../src/rate-limit/limiter.ts';
import { limitFor } from '../src/rate-limit/policy.ts';
import { createMemoryStore } from '../src/rate-limit/store.ts';
import type { RateLimitStore } from '../src/rate-limit/store.ts';
import {
  NOW,
  problemIn,
  recordingReporter,
  streamedRequest,
  testApp,
  trackedBody,
} from './support.ts';
import type { TestRegistry } from './support.ts';

const PLAYER_MAX = 120;
const ADDRESS_MAX = 300;

/** What @hono/node-server gives a request beside it: the socket it came in on. */
function from(address: string) {
  return { incoming: { socket: { remoteAddress: address } } };
}

const handlers: Handlers<TestRegistry> = {
  getThing: ({ params }) => ({ body: { thingId: params.thingId, name: 'thing' } }),
  createThing: ({ body }) => ({ body: { thingId: 'thing_1', name: body.name } }),
};

/** The test registry's pipeline, and a GET of a public thing from a given address. */
function limited(deps: Partial<AppDeps> = {}) {
  const app = testApp(handlers, deps);
  const get = (address: string, headers: Record<string, string> = {}, path = '/things/abc') =>
    Promise.resolve(app.request(path, { headers }, from(address)));
  return { app, get };
}

/** Sends `count` requests one after another and returns their statuses. */
async function statusesOf(
  count: number,
  send: (index: number) => Promise<Response>,
): Promise<number[]> {
  const statuses: number[] = [];
  for (let index = 0; index < count; index += 1) statuses.push((await send(index)).status);
  return statuses;
}

function all(count: number, status: number): number[] {
  return Array.from({ length: count }, () => status);
}

/** A resolver that makes `Authorization: Bearer <id>` a player with that id. */
const bearerPlayer: ResolvePrincipal = (request) => {
  const match = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  const principal: Principal | null =
    match?.[1] === undefined ? null : { kind: 'player', playerId: match[1] };
  return Promise.resolve(principal);
};

/** A logger that keeps its JSON lines, on the given clock. */
function recordingLog(now: () => number = () => NOW) {
  const lines: string[] = [];
  const logger = createLogger((line) => {
    lines.push(line);
  }, now);
  const parsed = () => lines.map((line) => JSON.parse(line) as Record<string, unknown>);
  return { lines, logger, parsed };
}

/** A memory store that records the keys it is asked to count. */
function countingStore() {
  const inner = createMemoryStore();
  const keys: string[] = [];
  const store: RateLimitStore = {
    hit: (key, windowMs, nowMs, overflowKey) => {
      keys.push(key);
      return inner.hit(key, windowMs, nowMs, overflowKey);
    },
  };
  return { store, keys };
}

/**
 * A store that fails every hit, with a message that quotes a key, as a database error can. A new
 * one each time: failure reports are throttled per store.
 */
function failingStore(): RateLimitStore {
  return {
    hit: () => Promise.reject(new Error('connection refused for key address:203.0.113.66')),
  };
}

// Requests are counted per player, or per client address when nobody is signed in, in fixed
// windows aligned to the clock (ADR 0086, spec §19.2).
describe('the rate limit', () => {
  it('limits are 120 a minute for a player and 300 for an address, one bucket for every route', () => {
    for (const endpointId of ['config.get', 'me.get', 'sessions.create', 'unmatched']) {
      expect(limitFor(endpointId, 'principal')).toEqual({
        bucket: 'default',
        max: PLAYER_MAX,
        windowMs: 60_000,
      });
      expect(limitFor(endpointId, 'address')).toEqual({
        bucket: 'default',
        max: ADDRESS_MAX,
        windowMs: 60_000,
      });
    }
  });

  it('roadmap §7: auth.guest has its own limits, 600 per 10 minutes for an address and 10 refusals for a device', () => {
    expect(limitFor('auth.guest', 'address')).toEqual({
      bucket: 'auth.guest',
      max: 600,
      windowMs: 600_000,
    });
    expect(limitFor('auth.guest', 'device')).toEqual({
      bucket: 'auth.guest.device',
      max: 10,
      windowMs: 600_000,
    });
  });

  it('roadmap §7: auth.guest is counted by address, whoever is signed in', async () => {
    // Every call would return a new session, so a count per player would never fill.
    const app = createApp({ commit: 'abc1234', now: () => NOW, resolvePrincipal: bearerPlayer });
    const post = (index: number) =>
      Promise.resolve(
        app.request(
          '/auth/guest',
          { method: 'POST', headers: { Authorization: `Bearer player_${String(index)}` } },
          from('203.0.113.9'),
        ),
      );

    expect(await statusesOf(600, post)).toEqual(all(600, 404));
    const response = await post(600);
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).not.toBeNull();
  });

  it('request max + 1 answers 429 rate_limited with Retry-After (§19.2)', async () => {
    // 20 s into a window: 40 s are left of it.
    const { get } = limited({ now: () => NOW + 20_000, resolvePrincipal: bearerPlayer });

    expect(await statusesOf(ADDRESS_MAX, () => get('203.0.113.1'))).toEqual(all(ADDRESS_MAX, 200));
    const response = await get('203.0.113.1');

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('40');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const problem = await problemIn(response);
    expect(problem.code).toBe('rate_limited');
    expect(problem.retryAfterSeconds).toBe(40);
    expect(problem.requestId).toBe(response.headers.get('x-request-id'));

    // A player's limit is their own.
    const player = { Authorization: 'Bearer player_1' };
    expect(await statusesOf(PLAYER_MAX, () => get('203.0.113.2', player))).toEqual(
      all(PLAYER_MAX, 200),
    );
    const refused = await get('203.0.113.2', player);
    expect(refused.status).toBe(429);
    expect(refused.headers.get('retry-after')).toBe('40');
  });

  it('Retry-After is at least 1, at the last millisecond of a window and when the clock steps back', async () => {
    const clock = { ms: NOW + 59_999 };
    const { get } = limited({ now: () => clock.ms });
    await statusesOf(ADDRESS_MAX, () => get('203.0.113.1'));

    const last = await get('203.0.113.1');
    expect(last.status).toBe(429);
    expect(last.headers.get('retry-after')).toBe('1');

    // The clock steps back inside the window: the count stands, and Retry-After is from the
    // clock as it reads now.
    clock.ms = NOW + 10_000;
    const back = await get('203.0.113.1');
    expect(back.status).toBe(429);
    expect(back.headers.get('retry-after')).toBe('50');

    // A store whose window is already over by this clock still answers at least 1, never 0 or
    // less: a client told to wait no time at all would retry at once.
    const stale: RateLimitStore = {
      hit: () => Promise.resolve({ count: ADDRESS_MAX + 1, resetAtMs: NOW - 5_000 }),
    };
    const answer = await limited({ rateLimitStore: stale }).get('203.0.113.1');
    expect(answer.status).toBe(429);
    expect(answer.headers.get('retry-after')).toBe('1');
    expect((await problemIn(answer)).retryAfterSeconds).toBe(1);
  });

  it('the next window passes again', async () => {
    const clock = { ms: NOW + 30_000 };
    const { get } = limited({ now: () => clock.ms });
    await statusesOf(ADDRESS_MAX, () => get('203.0.113.1'));
    expect((await get('203.0.113.1')).status).toBe(429);

    clock.ms = NOW + 59_999;
    expect((await get('203.0.113.1')).status).toBe(429);
    clock.ms = NOW + 60_000;
    expect((await get('203.0.113.1')).status).toBe(200);
  });

  it('two addresses have two buckets', async () => {
    const { get } = limited();
    await statusesOf(ADDRESS_MAX, () => get('203.0.113.1'));

    expect((await get('203.0.113.1')).status).toBe(429);
    expect((await get('203.0.113.2')).status).toBe(200);
    expect((await get('2001:db8::1')).status).toBe(200);
  });

  it('a player is counted by player id, from any address, and apart from other players', async () => {
    const { get } = limited({ resolvePrincipal: bearerPlayer });
    const one = { Authorization: 'Bearer player_1' };

    // Each request from another address: the player's count follows them.
    expect(
      await statusesOf(PLAYER_MAX, (index) => get(`198.51.100.${String(index)}`, one)),
    ).toEqual(all(PLAYER_MAX, 200));
    expect((await get('203.0.113.9', one)).status).toBe(429);

    // Another player from the same address, and nobody from it, have counts of their own.
    expect((await get('203.0.113.9', { Authorization: 'Bearer player_2' })).status).toBe(200);
    expect((await get('203.0.113.9')).status).toBe(200);
    expect((await get('198.51.100.0')).status).toBe(200);
  });

  it('with no trusted header, X-Forwarded-For and CF-Connecting-IP do not change the bucket', async () => {
    const { get } = limited();
    const forged = (index: number) => ({
      'X-Forwarded-For': `198.51.100.${String(index % 256)}`,
      'CF-Connecting-IP': `198.51.100.${String(index % 256)}`,
      'Fly-Client-IP': `198.51.100.${String(index % 256)}`,
      Forwarded: `for=198.51.100.${String(index % 256)}`,
    });

    expect(await statusesOf(ADDRESS_MAX, (index) => get('203.0.113.1', forged(index)))).toEqual(
      all(ADDRESS_MAX, 200),
    );
    expect((await get('203.0.113.1', forged(ADDRESS_MAX))).status).toBe(429);
  });

  it('with CLIENT_IP_HEADER set, that header keys the bucket, and a request without it falls back to the socket', async () => {
    const { get } = limited({ clientIpHeader: 'Fly-Client-IP' });
    const proxy = '203.0.113.250';
    const client = (address: string) => ({ 'fly-client-ip': address });

    expect(await statusesOf(ADDRESS_MAX, () => get(proxy, client('203.0.113.1')))).toEqual(
      all(ADDRESS_MAX, 200),
    );
    expect((await get(proxy, client('203.0.113.1'))).status).toBe(429);
    // The same client through another proxy machine is still the same caller.
    expect((await get('203.0.113.251', client('203.0.113.1'))).status).toBe(429);
    // Another client through the same proxy has a bucket of its own.
    expect((await get(proxy, client('203.0.113.2'))).status).toBe(200);
    // X-Forwarded-For is not the trusted header: it changes nothing.
    expect(
      (await get(proxy, { ...client('203.0.113.1'), 'X-Forwarded-For': '198.51.100.1' })).status,
    ).toBe(429);

    // Without the header, the socket's address is the key: the proxy's own bucket.
    expect(await statusesOf(ADDRESS_MAX, () => get(proxy))).toEqual(all(ADDRESS_MAX, 200));
    expect((await get(proxy)).status).toBe(429);
    expect((await get(proxy, client('203.0.113.3'))).status).toBe(200);
  });

  it('an IPv4 address mapped into IPv6 is the same caller', async () => {
    const { get } = limited();
    await statusesOf(ADDRESS_MAX, () => get('203.0.113.7'));

    expect((await get('::ffff:203.0.113.7')).status).toBe(429);
    expect((await get('::FFFF:cb00:7107')).status).toBe(429);

    const trusting = limited({ clientIpHeader: 'CF-Connecting-IP' });
    await statusesOf(ADDRESS_MAX, () =>
      trusting.get('203.0.113.250', { 'CF-Connecting-IP': '2001:DB8:0:0::1' }),
    );
    expect(
      (await trusting.get('203.0.113.250', { 'CF-Connecting-IP': '2001:db8::1' })).status,
    ).toBe(429);
  });

  it('of max + 10 requests sent at once, exactly max pass', async () => {
    const { get } = limited();

    const responses = await Promise.all(
      Array.from({ length: ADDRESS_MAX + 10 }, () => get('203.0.113.1')),
    );

    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(ADDRESS_MAX);
    expect(statuses.filter((status) => status === 429)).toHaveLength(10);
  });

  it('a store that fails is not a way past the limit: the request after the limit is 429', async () => {
    const { get } = limited({ rateLimitStore: failingStore(), reporter: recordingReporter() });

    expect(await statusesOf(ADDRESS_MAX, () => get('203.0.113.70'))).toEqual(all(ADDRESS_MAX, 200));
    const over = await get('203.0.113.70');
    expect(over.status).toBe(429);
    expect(Number(over.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
  });

  it("a failing store's fallback is one per app: every route counts in it", async () => {
    const { get } = limited({ rateLimitStore: failingStore(), reporter: recordingReporter() });
    await statusesOf(ADDRESS_MAX, () => get('203.0.113.71'));

    // An unmatched path is limited by another mount of the limiter, on the same count.
    expect((await get('203.0.113.71', {}, '/no-such-path')).status).toBe(429);
  });

  it('a failing store does not stop a request under the limit', async () => {
    const { get } = limited({ rateLimitStore: failingStore(), reporter: recordingReporter() });

    expect((await get('203.0.113.72')).status).toBe(200);
    expect((await get('203.0.113.73')).status).toBe(200);
  });

  it('a store that throws or rejects: the hit falls back to memory, is logged and reported, and passes', async () => {
    const throwing: RateLimitStore = {
      hit: () => {
        throw new TypeError('store bug near address:203.0.113.66');
      },
    };
    for (const store of [failingStore(), throwing]) {
      const { lines, logger, parsed } = recordingLog();
      const reporter = recordingReporter();
      const { get } = limited({ rateLimitStore: store, logger, reporter });

      const response = await get('203.0.113.66');

      expect(response.status).toBe(200);
      expect(parsed()).toContainEqual(
        expect.objectContaining({
          level: 'error',
          msg: 'rate limit store failed',
          endpoint: 'things.get',
          error: store === throwing ? 'TypeError' : 'Error',
          failures: 1,
        }),
      );
      expect(reporter.reported).toHaveLength(1);
      expect(reporter.reported[0]?.context).toEqual({ endpoint: 'things.get' });
      // Neither the error's message nor the key it quotes reaches the log.
      expect(lines.join('\n')).not.toContain('203.0.113.66');
    }
  });

  it('a database error from the store is logged with its SQLSTATE and never its message', async () => {
    // As pg raises a statement timeout: the server's code, and a message that can quote a value.
    const timeout = Object.assign(new Error('canceling statement do-not-log-203.0.113.68'), {
      code: '57014',
      severity: 'ERROR',
    });
    const store: RateLimitStore = { hit: () => Promise.reject(timeout) };
    const { lines, logger, parsed } = recordingLog();
    const { get } = limited({ rateLimitStore: store, logger, reporter: recordingReporter() });

    expect((await get('203.0.113.68')).status).toBe(200);

    expect(parsed()).toContainEqual(
      expect.objectContaining({
        msg: 'rate limit store failed',
        error: 'Error',
        sqlstate: '57014',
      }),
    );
    expect(lines.join('\n')).not.toContain('do-not-log');
  });

  it('a store that throws a value that is not an Error reports a NonErrorThrown, and the value goes nowhere', async () => {
    const marker = 'do-not-send-store-203.0.113.67';
    const thrown: unknown = marker;
    const throwing: RateLimitStore = {
      hit: async () => {
        await Promise.resolve();
        throw thrown;
      },
    };
    const { lines, logger } = recordingLog();
    const reporter = recordingReporter();
    const { get } = limited({ rateLimitStore: throwing, logger, reporter });

    const response = await get('203.0.113.67');

    expect(response.status).toBe(200);
    expect(reporter.reported).toHaveLength(1);
    const reported = reporter.reported[0]?.error;
    expect(reported).toBeInstanceOf(Error);
    expect((reported as Error).name).toBe('NonErrorThrown');
    expect(inspect(reporter.reported, { depth: null })).not.toContain(marker);
    expect(reporter.reported[0]?.context).toEqual({ endpoint: 'things.get' });
    expect((reported as Error).message).not.toContain(marker);
    expect(lines.join('\n')).not.toContain(marker);
  });

  it('a reporter that throws while the store fails still lets the request through, and the failure is logged', async () => {
    const { logger, parsed } = recordingLog();
    const throwingReporter: ErrorReporter = {
      enabled: true,
      report: () => {
        throw new Error('reporter down');
      },
      reportCrash: () => undefined,
      close: () => Promise.resolve(),
    };
    const { get } = limited({ rateLimitStore: failingStore(), logger, reporter: throwingReporter });

    const response = await get('203.0.113.66');

    // Fail-open holds: the reporter's fault is not the caller's 500.
    expect(response.status).toBe(200);
    expect(parsed()).toEqual([
      expect.objectContaining({ level: 'error', msg: 'rate limit store failed', failures: 1 }),
      expect.objectContaining({ level: 'info', msg: 'request', status: 200 }),
    ]);
  });

  it('at the cap, a new player and a new address land in different overflow counters, each held to its own limit (ADR 0086)', async () => {
    const clock = { ms: NOW };
    const { parsed, logger } = recordingLog(() => clock.ms);
    const reporter = recordingReporter();
    const { get } = limited({
      now: () => clock.ms,
      rateLimitStore: createMemoryStore({ maxKeys: 1 }),
      logger,
      reporter,
      resolvePrincipal: bearerPlayer,
    });
    const newAddress = (index: number) =>
      `198.51.${String(100 + (index >> 8))}.${String(index & 255)}`;
    const player = (index: number) => ({ Authorization: `Bearer player_${String(index)}` });
    await statusesOf(ADDRESS_MAX, () => get('203.0.113.1'));

    // The one live counter stays its caller's own.
    expect((await get('203.0.113.1')).status).toBe(429);
    // New players share the players' overflow, held to a player's limit: 120 pass in all.
    expect(await statusesOf(PLAYER_MAX, (index) => get('203.0.113.9', player(index)))).toEqual(
      all(PLAYER_MAX, 200),
    );
    expect((await get('203.0.113.9', player(PLAYER_MAX))).status).toBe(429);
    // New addresses share an overflow of their own, which the players never touched: 300 pass.
    expect(await statusesOf(ADDRESS_MAX, (index) => get(newAddress(index)))).toEqual(
      all(ADDRESS_MAX, 200),
    );
    const refused = await get('203.0.113.2');

    expect(refused.status).toBe(429);
    expect(refused.headers.get('retry-after')).toBe('60');
    expect((await problemIn(refused)).code).toBe('rate_limited');
    // A full store is not a fault: it is logged once a minute, and nothing is reported.
    expect(reporter.reported).toEqual([]);
    const warnings = () =>
      parsed()
        .filter((line) => line.msg === 'rate limit store full: new callers share one counter')
        .map((line) => [line.level, line.overflowed]);
    expect(warnings()).toEqual([['warn', 1]]);

    // Next window: the old counter has expired, so the next new caller gets a counter of its own
    // again, and the one after it goes to the overflow.
    clock.ms = NOW + 60_000;
    expect(await statusesOf(ADDRESS_MAX, () => get('203.0.113.2'))).toEqual(all(ADDRESS_MAX, 200));
    expect((await get('203.0.113.2')).status).toBe(429);
    expect((await get('203.0.113.3')).status).toBe(200);
    // The second line counts the overflows of the first window that the first line didn't (121
    // players and 301 addresses, less the one it told), and its own.
    expect(warnings()).toEqual([
      ['warn', 1],
      ['warn', PLAYER_MAX + 1 + ADDRESS_MAX + 1 - 1 + 1],
    ]);
  });

  it('the overflow counter a caller would share is named by its kind and its bucket', async () => {
    const inner = createMemoryStore();
    const asked: string[] = [];
    const store: RateLimitStore = {
      hit: (key, windowMs, nowMs, overflowKey) => {
        asked.push(`${key} -> ${overflowKey}`);
        return inner.hit(key, windowMs, nowMs, overflowKey);
      },
    };
    const { get } = limited({ rateLimitStore: store, resolvePrincipal: bearerPlayer });

    await get('203.0.113.1');
    await get('203.0.113.1', { Authorization: 'Bearer player_1' });
    await get('2001:db8:1:2::3', {}, '/nowhere');

    expect(asked).toEqual([
      'default:address:203.0.113.1 -> overflow:address:default',
      'default:principal:player:player_1 -> overflow:principal:default',
      'default:address:2001:db8:1:2::/64 -> overflow:address:default',
    ]);
  });

  it('an IPv6 caller is counted by its /64, which one host can hold whole', async () => {
    const { get } = limited();

    expect(
      await statusesOf(ADDRESS_MAX, (index) => get(`2001:db8:1:2::${index.toString(16)}`)),
    ).toEqual(all(ADDRESS_MAX, 200));

    expect((await get('2001:db8:1:2:ffff:ffff:ffff:ffff')).status).toBe(429);
    expect((await get('2001:DB8:1:2:0:0:0:1')).status).toBe(429);
    expect((await get('2001:db8:1:3::1')).status).toBe(200);
    expect((await get('2001:db8:1::1')).status).toBe(200);
  });

  it('a 429 is counted before the access check, so a 401 loop is limited too', async () => {
    const { get } = limited();
    const guess = () => get('203.0.113.1', { Authorization: 'Bearer guess' }, '/me/thing');

    expect(await statusesOf(ADDRESS_MAX, guess)).toEqual(all(ADDRESS_MAX, 401));
    const response = await guess();

    expect(response.status).toBe(429);
    expect((await problemIn(response)).code).toBe('rate_limited');
    expect(response.headers.get('www-authenticate')).toBeNull();
  });

  it('/health is never limited', async () => {
    const { store, keys } = countingStore();
    const app = createApp({ commit: 'abc1234', rateLimitStore: store });

    for (let index = 0; index < ADDRESS_MAX + 10; index += 1) {
      const response = await app.request('/health', {}, from('203.0.113.1'));
      expect(response.status).toBe(200);
    }
    expect((await app.request('/health', { method: 'HEAD' }, from('203.0.113.1'))).status).toBe(
      200,
    );
    expect(keys).toEqual([]);

    // The routes beside it are counted.
    await app.request('/config', {}, from('203.0.113.1'));
    expect(keys).toHaveLength(1);
  });

  it('no log line holds the address', async () => {
    const addresses = ['203.0.113.77', '198.51.100.77', '2001:db8::77', '203.0.113.66'];
    const { lines, logger } = recordingLog();
    const reporter = recordingReporter();
    const trusting = limited({ logger, reporter, clientIpHeader: 'Fly-Client-IP' });
    const failing = limited({ logger, reporter, rateLimitStore: failingStore() });
    const headers = { 'Fly-Client-IP': '198.51.100.77', 'X-Forwarded-For': '2001:db8::77' };

    announceClientAddress(logger, 'Fly-Client-IP');
    announceClientAddress(logger, undefined);
    await statusesOf(ADDRESS_MAX + 2, () => trusting.get('203.0.113.77', headers));
    await statusesOf(2, () => trusting.get('203.0.113.77', headers, '/nowhere'));
    await statusesOf(2, () => trusting.get('203.0.113.77', {}, '/me/thing'));
    await failing.get('203.0.113.66', headers);

    expect(lines.filter((line) => line.includes('"status":429'))).not.toEqual([]);
    expect(lines.filter((line) => line.includes('rate limit store failed'))).not.toEqual([]);
    for (const address of addresses) {
      expect(lines.filter((line) => line.includes(address))).toEqual([]);
    }
  });

  it("a path that matches no route is counted against the caller's address and answers 429 past the limit", async () => {
    const { parsed, logger } = recordingLog();
    const { get } = limited({ logger, resolvePrincipal: bearerPlayer });
    const half = ADDRESS_MAX / 2;

    // One bucket for routes and for paths that match none.
    expect(await statusesOf(half, () => get('203.0.113.1', {}, '/nowhere'))).toEqual(
      all(half, 404),
    );
    expect(await statusesOf(half, () => get('203.0.113.1'))).toEqual(all(half, 200));
    const response = await get('203.0.113.1', {}, '/nowhere');

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('60');
    expect((await problemIn(response)).code).toBe('rate_limited');
    // Counted by address even with a player's credentials: no route, no one to resolve.
    expect((await get('203.0.113.1', { Authorization: 'Bearer player_1' }, '/x')).status).toBe(429);
    // The log still names no endpoint for it.
    expect(parsed().at(-1)).toMatchObject({ endpoint: 'none', status: 429 });
    expect((await get('203.0.113.2', {}, '/nowhere')).status).toBe(404);
  });

  it("an allowed caller's oversized chunked body answers 413 and is counted", async () => {
    const { app, get } = limited();
    await statusesOf(ADDRESS_MAX - 1, () => get('203.0.113.1'));
    const { stream, state } = trackedBody(70_000);

    const response = await app.request(streamedRequest('/things', stream), {}, from('203.0.113.1'));

    expect(response.status).toBe(413);
    expect((await problemIn(response)).code).toBe('payload_too_large');
    expect(state.cancelled || state.pulledBytes < 70_000).toBe(true);
    expect((await get('203.0.113.1')).status).toBe(429);
  });

  it('store failures are logged and reported at most once a minute, with their count', async () => {
    const clock = { ms: NOW };
    const { parsed, logger } = recordingLog(() => clock.ms);
    const reporter = recordingReporter();
    const { get } = limited({
      now: () => clock.ms,
      rateLimitStore: failingStore(),
      logger,
      reporter,
    });
    const failures = () =>
      parsed()
        .filter((line) => line.msg === 'rate limit store failed')
        .map((line) => line.failures);

    expect(await statusesOf(5, () => get('203.0.113.1'))).toEqual(all(5, 200));
    expect(failures()).toEqual([1]);
    expect(reporter.reported).toHaveLength(1);

    clock.ms = NOW + 59_999;
    await get('203.0.113.1');
    expect(failures()).toEqual([1]);
    expect(reporter.reported).toHaveLength(1);

    // A minute after the last report: one more, counting the five it held back and itself.
    clock.ms = NOW + 60_000;
    await get('203.0.113.1');
    expect(failures()).toEqual([1, 6]);
    expect(reporter.reported).toHaveLength(2);

    // A clock that steps back does not hold reports back until it catches up.
    clock.ms = NOW;
    await get('203.0.113.1');
    expect(failures()).toEqual([1, 6, 1]);
    expect(reporter.reported).toHaveLength(3);
  });

  it('callerOf keys a player and an admin apart, and nobody by address', () => {
    const player = callerOf({ kind: 'player', playerId: 'x1' }, '203.0.113.1');
    const admin = callerOf(
      { kind: 'admin', handle: 'x1', role: 'admin', expiresAtMs: 0, sessionKey: '' },
      '203.0.113.1',
    );

    expect(player).toEqual({ kind: 'principal', id: 'player:x1' });
    expect(admin).toEqual({ kind: 'principal', id: 'admin:x1' });
    expect(callerOf(null, '203.0.113.1')).toEqual({ kind: 'address', id: '203.0.113.1' });
  });

  it('callerOf keys an IPv6 address by its /64, and IPv4 by the address', () => {
    const idOf = (address: string) => callerOf(null, address).id;

    expect(idOf('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2::/64');
    expect(idOf('2001:DB8:1:2::')).toBe('2001:db8:1:2::/64');
    expect(idOf('2001:db8::1')).toBe('2001:db8::/64');
    expect(idOf('2001:0:0:1::5')).toBe('2001:0:0:1::/64');
    expect(idOf('::1')).toBe('::/64');
    expect(idOf('fe80::1%lo0')).toBe('fe80::/64');
    expect(idOf('::ffff:203.0.113.1')).toBe('203.0.113.1');
    expect(idOf('203.0.113.1')).toBe('203.0.113.1');
    expect(idOf('unknown')).toBe('unknown');
  });
});

/** The address `clientAddressOf` finds for a request, with `header` trusted. */
async function addressOf(
  header: string | undefined,
  socket: string | undefined,
  headers: Record<string, string> = {},
): Promise<string> {
  const app = new Hono<ApiEnv>();
  app.get('/', (c) => c.text(clientAddressOf(c, header)));
  const response = await app.request(
    '/',
    { headers },
    socket === undefined ? undefined : from(socket),
  );
  return response.text();
}

describe('clientAddressOf', () => {
  it("is the socket's address, or 'unknown' with no socket", async () => {
    expect(await addressOf(undefined, '203.0.113.1')).toBe('203.0.113.1');
    expect(await addressOf(undefined, undefined)).toBe('unknown');
    expect(await addressOf('Fly-Client-IP', undefined, { 'Fly-Client-IP': 'x' })).toBe('unknown');
  });

  it('reads no header unless one is trusted', async () => {
    const forged = { 'X-Forwarded-For': '198.51.100.1', 'Fly-Client-IP': '198.51.100.2' };

    expect(await addressOf(undefined, '203.0.113.1', forged)).toBe('203.0.113.1');
    expect(await addressOf('CF-Connecting-IP', '203.0.113.1', forged)).toBe('203.0.113.1');
    expect(await addressOf('Fly-Client-IP', '203.0.113.1', forged)).toBe('198.51.100.2');
  });

  it("a trusted header that holds a list, a host name, 46 characters or nothing falls back to the socket's address", async () => {
    // An address with a zone, which Node accepts as IPv6, 46 characters long.
    const long = `fe80::1%${'a'.repeat(38)}`;
    expect(long).toHaveLength(46);

    for (const value of [
      '198.51.100.1, 198.51.100.2',
      '198.51.100.1,198.51.100.2',
      'client.example.com',
      long,
      '',
      ' ',
      '198.51.100.1:443',
      '[2001:db8::1]',
      'unknown',
      '010.0.0.1',
    ]) {
      expect(
        await addressOf('X-Client-Address', '203.0.113.1', { 'X-Client-Address': value }),
        value,
      ).toBe('203.0.113.1');
    }
    expect(await addressOf('X-Client-Address', '203.0.113.1')).toBe('203.0.113.1');
  });

  it('takes one address of up to 45 characters, written one way', async () => {
    const read = (value: string) =>
      addressOf('X-Client-Address', '203.0.113.1', { 'X-Client-Address': value });
    const longest = 'ffff:ffff:ffff:ffff:ffff:ffff:255.255.255.255';
    expect(longest).toHaveLength(45);

    expect(await read('198.51.100.1')).toBe('198.51.100.1');
    expect(await read(longest)).toBe('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff');
    expect(await read('2001:DB8:0:0::1')).toBe('2001:db8::1');
    expect(await read('::ffff:198.51.100.1')).toBe('198.51.100.1');
    expect(await read('::FFFF:c633:6401')).toBe('198.51.100.1');
    expect(await addressOf(undefined, '::ffff:203.0.113.7')).toBe('203.0.113.7');
  });
});

describe('the start line', () => {
  it('names the trusted header, and warns when there is none', () => {
    const { parsed, logger } = recordingLog();

    announceClientAddress(logger, 'Fly-Client-IP');
    announceClientAddress(logger, undefined);

    expect(parsed()).toEqual([
      expect.objectContaining({ level: 'info', clientIpHeader: 'Fly-Client-IP' }),
      expect.objectContaining({ level: 'warn' }),
    ]);
    expect(parsed()[1]?.msg).toMatch(/CLIENT_IP_HEADER/);
    expect(parsed()[1]?.msg).toMatch(/one bucket/);
  });
});

import { endpoints } from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import type { Pool } from '../src/db/pool.ts';
import { silentLogger } from '../src/observability/log.ts';
import { createPostgresStore } from '../src/rate-limit/postgres-store.ts';
import { createMemoryStore } from '../src/rate-limit/store.ts';
import type { RateLimitStore } from '../src/rate-limit/store.ts';
import { useTestDatabase } from './db/harness.ts';
import { NOW } from './support.ts';

// Two machines of the API, one database: a caller has one limit, not one per machine (ADR 0094,
// D7 of BE-02). Each instance has its own pool and store, as two processes would.
const db = useTestDatabase();

/** An anonymous caller's limit per minute (ADR 0086). */
const ADDRESS_MAX = 300;
const MINUTE = 60_000;
const HASH_KEY = Buffer.alloc(32, 0x44);
const CALLER = { incoming: { socket: { remoteAddress: '203.0.113.50' } } };
const PATH = endpoints.getConfig.path;

/** The real app, on one clock shared by both instances. */
function instance(store: RateLimitStore, clock: { ms: number }) {
  const app = createApp({ commit: 'abc1234', now: () => clock.ms, rateLimitStore: store });
  return () => Promise.resolve(app.request(PATH, {}, CALLER));
}

function postgresStore(pool: Pool): RateLimitStore {
  return createPostgresStore({ pool, hashKey: HASH_KEY, logger: silentLogger });
}

/** Sends `count` requests one after another, alternating between the instances. */
async function inTurn(count: number, instances: readonly (() => Promise<Response>)[]) {
  const responses: Response[] = [];
  for (let i = 0; i < count; i += 1) {
    const send = instances[i % instances.length];
    if (send === undefined) throw new Error('no instance');
    responses.push(await send());
  }
  return responses;
}

function statuses(responses: readonly Response[]): Record<number, number> {
  const counted: Record<number, number> = {};
  for (const { status } of responses) counted[status] = (counted[status] ?? 0) + 1;
  return counted;
}

describe('BE-02 done-when: two instances of the app share one rate limit (ADR 0086)', () => {
  it('two instances of the API on one database count every hit in one limit', async () => {
    const clock = { ms: NOW };
    const both = [
      instance(postgresStore(db.pool), clock),
      instance(postgresStore(db.createPool()), clock),
    ];

    const sent = await inTurn(ADDRESS_MAX + 1, both);

    expect(sent.slice(0, ADDRESS_MAX).filter(({ status }) => status !== 200)).toEqual([]);
    const last = sent[ADDRESS_MAX];
    expect(last?.status).toBe(429);
    const retryAfter = Number(last?.headers.get('retry-after'));
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);

    // A fresh window, and every request at once across both instances.
    clock.ms = NOW + MINUTE;
    const burst = await Promise.all(
      Array.from(
        { length: 400 },
        (_, i) => (i % 2 === 0 ? both[0] : both[1])?.() ?? Promise.reject(new Error('no instance')),
      ),
    );

    expect(statuses(burst)).toEqual({ 200: ADDRESS_MAX, 429: 100 });
  });

  it('two memory stores do not share a limit', async () => {
    // The negative control: the interim of ADR 0086, a store per process, lets the caller through
    // more than its limit, which is what the test above would catch.
    const clock = { ms: NOW };
    const both = [instance(createMemoryStore(), clock), instance(createMemoryStore(), clock)];

    const sent = await inTurn(ADDRESS_MAX + 1, both);

    expect(sent.filter(({ status }) => status === 200).length).toBeGreaterThan(ADDRESS_MAX);
  });
});

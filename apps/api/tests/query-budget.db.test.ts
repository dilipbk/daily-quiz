import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { GuestResponse, PlayMode, Session } from '@repo/contracts';
import { completionFixture, globalDailySetFixture } from '@repo/contracts/fixtures';
import { eq } from 'drizzle-orm';
import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import { seedPlayers } from '../seed/players.ts';
import { createApp } from '../src/app.ts';
import { createConfigService } from '../src/config/service.ts';
import { defaultConfigValues } from '../src/config/values.ts';
import { createDb, inTransaction } from '../src/db/client.ts';
import { createAuth, createIdentityService } from '../src/identity/index.ts';
import type { Pool } from '../src/db/pool.ts';
import { silentLogger } from '../src/observability/log.ts';
import { insertPlayer } from '../src/players/index.ts';
import { players } from '../src/players/tables.ts';
import { createPostgresStore } from '../src/rate-limit/postgres-store.ts';
import type { PostgresStore } from '../src/rate-limit/postgres-store.ts';
import type { RateLimitStore } from '../src/rate-limit/store.ts';
import { handlersOf } from '../src/routes.ts';
import { publisher } from './publisher.ts';
import { NOW } from './support.ts';
import {
  countQueries,
  expectIndexUsed,
  expectAtMostQueries,
  expectExactQueries,
  explainOf,
  useTestDatabase,
} from './db/harness.ts';

// Every round trip to the database is counted, so a handler's cost is a number a test holds, and
// an index the planner should use is asserted on the real plan (D6, BE-02; roadmap §7).
const db = useTestDatabase();

const SEEDED = 100_000;

describe('query counts and budgets', () => {
  it('the counter counts every statement, BEGIN and COMMIT included', async () => {
    const marker = randomUUID();
    const { queries } = await countQueries(db, () =>
      inTransaction(createDb(db.pool), async (tx) => {
        await insertPlayer(tx);
        await tx.insert(players).values({ id: marker });
      }),
    );

    expect(queries.count).toBe(4);
    expect(queries.statements).toHaveLength(4);
    expect(queries.statements[0]).toMatch(/^begin$/i);
    expect(queries.statements[1]).toMatch(/^insert into "players"/);
    expect(queries.statements[2]).toMatch(/^insert into "players".*\$1/);
    expect(queries.statements[3]).toMatch(/^commit$/i);
    // The text with its placeholders, never a value.
    expect(queries.statements.join('\n')).not.toContain(marker);
  });

  it('pool.query is counted once, though it goes through a client', async () => {
    const { result, queries } = await countQueries(db, () => db.pool.query('SELECT 1 AS one'));
    expect(result.rows).toEqual([{ one: 1 }]);
    expect(queries).toEqual({ count: 1, statements: ['SELECT 1 AS one'] });
  });

  it('a statement on a second pool of the same database is counted', async () => {
    const second = db.createPool();
    const { queries } = await countQueries(db, async () => {
      await db.pool.query('SELECT 1');
      const client = await second.connect();
      try {
        await client.query('SELECT 2');
        await client.query({ text: 'SELECT $1::int', values: [3] });
      } finally {
        client.release();
      }
    });
    expect(queries.statements).toEqual(['SELECT 1', 'SELECT 2', 'SELECT $1::int']);
  });

  it('nothing is counted outside countQueries', async () => {
    await db.pool.query('SELECT 1');
    const { queries } = await countQueries(db, () => Promise.resolve());
    expect(queries).toEqual({ count: 0, statements: [] });
  });

  it('a run within its budget returns its result', async () => {
    const result = await expectAtMostQueries(db, 1, () => db.pool.query('SELECT 7 AS seven'));
    expect(result.rows).toEqual([{ seven: 7 }]);
  });

  it('an N+1 goes over its budget and the failure lists the statements', async () => {
    const app = createDb(db.pool);
    const ids: string[] = [];
    for (let i = 0; i < 5; i += 1) ids.push((await insertPlayer(app)).id);

    const reading = expectAtMostQueries(db, 2, async () => {
      for (const id of ids) await app.select().from(players).where(eq(players.id, id));
    });

    await expect(reading).rejects.toThrow('5 statements against a budget of 2');
    const message = await reading.then(
      () => '',
      (error: unknown) => (error as Error).message,
    );
    for (let n = 1; n <= 5; n += 1) {
      expect(message).toMatch(new RegExp(`^${String(n)}\\. select .*\\$1`, 'm'));
    }
    expect(message).not.toContain(ids[0]);
  });

  it('seeding 100,000 players is one statement, and a second run adds none', async () => {
    const app = createDb(db.pool);
    const { result, queries } = await countQueries(db, () => seedPlayers(app, SEEDED));
    expect(result).toBe(SEEDED);
    expect(queries.count).toBe(1);
    expect(await seedPlayers(app, SEEDED)).toBe(0);

    const first = await app
      .select({ id: players.id })
      .from(players)
      .where(eq(players.id, '00000000-0000-7000-8000-000000000001'));
    expect(first).toHaveLength(1);
    const last = await app
      .select({ id: players.id })
      .from(players)
      .where(eq(players.id, '00000000-0000-7000-8000-000000100000'));
    expect(last).toHaveLength(1);
  });

  it('a primary-key lookup on 100,000 players uses players_pkey', async () => {
    // Seeded by the test before; the call is safe to repeat.
    await seedPlayers(createDb(db.pool), SEEDED);
    const plan = await explainOf(db, {
      sql: 'SELECT id, created_at FROM players WHERE id = $1',
      params: ['00000000-0000-7000-8000-000000054321'],
    });
    expectIndexUsed(plan, 'players_pkey');
  });

  it('expectIndexUsed fails on a plan that cannot use the index, naming its nodes', async () => {
    const plan = await explainOf(db, {
      sql: 'SELECT id FROM players WHERE created_at > $1',
      params: [new Date(0)],
    });
    expect(() => {
      expectIndexUsed(plan, 'players_pkey');
    }).toThrow(/players_pkey.*Seq Scan/);
  });
});

/**
 * The round trips of one request through the whole pipeline, the limiter's one statement
 * included (D6), by handler name. A handler with no row here fails the first test below.
 */
const HANDLER_BUDGETS: Readonly<Record<string, number>> = {
  getConfig: 1,
  // A new guest: the limit, the lookup, one transaction of four inserts, the session. Then
  // the sweep of expired sessions, which the answer doesn't wait for (ADR 0141).
  authGuest: 10,
  // Better Auth reads a session in two statements; then the limit and the handler's one.
  getMe: 4,
  updateMe: 9,
  putDevice: 4,
  // ADR 0121: the ledgers and the stored figures are one statement.
  getProgress: 4,
  // The catalogue (ADR 0114): the taxonomy is code, and each list or detail is one select.
  getDomains: 1,
  getTopic: 1,
  listQuizzes: 2,
  getQuiz: 2,
  listCollections: 2,
  getCollection: 2,
  // ADR 0119: the body is one read after the limit.
  getGlobalDailySet: 2,
  // A new session: the limit, Better Auth's two, then the lookup, the live version, the insert.
  createSession: 6,
  // ADR 0121. Before the transaction: the limit, Better Auth's two, the session, the daily's
  // body, the percentile's count. In it: BEGIN, the lock's two, the progress, the four writes,
  // COMMIT.
  completeSession: 15,
};

/** A session that exists: the limit, Better Auth's two, the lookup. */
const EXISTING_SESSION_BUDGET = 4;
/** A completion sent again: the limit, Better Auth's two, the session with its stored result. */
const REPLAYED_COMPLETION_BUDGET = 4;
/** A completed session fetched again: the same lookup, and the percentile's count. */
const COMPLETED_SESSION_BUDGET = 5;

/** ADR 0124. A quiz: the limit, Better Auth's two, then the lookup, the two live reads, the insert. */
const NEW_QUIZ_SESSION_BUDGET = 7;
/** One the player holds: the lookup, then the questions it pinned. */
const HELD_QUIZ_SESSION_BUDGET = 5;
/** Practice of a quiz that is not completed: the lookup only. */
const REFUSED_PRACTICE_BUDGET = 4;
/** As a daily's, without the percentile's count; a replay also writes no streak day. */
const QUIZ_COMPLETION_BUDGET = 14;
const REPLAY_COMPLETION_BUDGET = 13;

/** What a bearer token adds to a public endpoint: Better Auth's two reads of the session. */
const SIGNED_IN_EXTRA = 2;

/** A guest call for a device that has its player: the limit, the lookup, the session, the sweep. */
const GUEST_RENEWAL_BUDGET = 4;
/** `GET /api/auth/get-session`: the limit, and Better Auth's two reads. */
const GET_SESSION_BUDGET = 3;

/** The budgets of what is served outside the registry's handlers. */
const NOT_MODIFIED_BUDGET = 1;
const OPENAPI_BUDGET = 1;
const UNMATCHED_BUDGET = 1;
const HEALTH_BUDGET = 0;

/** What @hono/node-server gives a request beside it: the socket it came in on. */
const fromCaller = { incoming: { socket: { remoteAddress: '203.0.113.40' } } };

/** The real app on the counted pool, with the Postgres store the API wires. */
/**
 * The Postgres store the API wires, after its first hit: a process's first hit starts a sweep
 * (ADR 0094), which is not a request's cost, so it is run and settled before anything is counted.
 * The clock stays at NOW, so no other sweep is due.
 */
async function sweptStore(pool: Pool, hashKey: Buffer): Promise<PostgresStore> {
  const store = createPostgresStore({ pool, hashKey, logger: silentLogger });
  await store.hit('warm-up', 60_000, NOW, 'overflow:address:default');
  await store.idle();
  return store;
}

/** The real app on the counted pool, with the given store. Work that no answer waits for is counted too. */
function appOn(rateLimitStore: RateLimitStore) {
  const drizzle = createDb(db.pool);
  const auth = createAuth({ db: drizzle, secret: 'a'.repeat(43), logger: silentLogger });
  const work: Promise<void>[] = [];
  const app = createApp({
    commit: 'abc1234',
    now: () => NOW,
    rateLimitStore,
    background: (started) => work.push(started),
    identity: { db: drizzle, auth, ready: () => true },
  });
  return async (
    path: string,
    headers: Record<string, string> = {},
    method = 'GET',
    body?: unknown,
  ) => {
    const response = await app.request(
      path,
      {
        method,
        headers: {
          ...headers,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      fromCaller,
    );
    await Promise.all(work);
    return response;
  };
}

/** The handlers whose budget a test below has measured; the last test compares it with the rows. */
const measured = new Set<string>();

describe('the budget of every request', () => {
  it('every handler has a query budget', () => {
    const drizzle = createDb(db.pool);
    const handlers = handlersOf({
      config: createConfigService(defaultConfigValues),
      identity: createIdentityService({
        db: drizzle,
        auth: createAuth({ db: drizzle, secret: 'a'.repeat(43), logger: silentLogger }),
        limitDevice: () => Promise.resolve(),
        ready: () => true,
        logger: silentLogger,
        background: () => undefined,
      }),
      db: drizzle,
      logger: silentLogger,
    });

    expect(Object.keys(handlers).filter((name) => !(name in HANDLER_BUDGETS))).toEqual([]);
  });

  it("getConfig is exactly one statement: the limiter's upsert", async () => {
    const get = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x33)));
    const { result, queries } = await countQueries(db, () => get('/config'));

    expect(result.status).toBe(200);
    expect(queries.count).toBe(HANDLER_BUDGETS.getConfig);
    measured.add('getConfig');
    expect(queries.statements[0]).toMatch(
      /^insert into "rate_limit_windows" .* on conflict \("key_hash","window_start"\) do update .* returning "hits"$/,
    );
  });

  it('a 304 from getConfig, /openapi.json, an unmatched path and /health keep their budgets', async () => {
    const get = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x33)));
    const first = await get('/config');
    const etag = first.headers.get('etag') ?? '';
    expect(etag).not.toBe('');

    expect(
      (
        await expectExactQueries(db, NOT_MODIFIED_BUDGET, () =>
          get('/config', { 'If-None-Match': etag }),
        )
      ).status,
    ).toBe(304);
    expect((await expectExactQueries(db, OPENAPI_BUDGET, () => get('/openapi.json'))).status).toBe(
      200,
    );
    expect(
      (await expectExactQueries(db, UNMATCHED_BUDGET, () => get('/no-such-path'))).status,
    ).toBe(404);
    expect((await expectExactQueries(db, HEALTH_BUDGET, () => get('/health'))).status).toBe(200);
  });

  it('the identity handlers and get-session keep their budgets', async () => {
    const send = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x35)));
    const pair = { deviceId: randomUUID(), deviceSecret: randomBytes(32).toString('base64url') };
    const guest = () => send('/auth/guest', {}, 'POST', pair);

    const created = await expectExactQueries(db, HANDLER_BUDGETS.authGuest ?? 0, guest);
    expect(created.status).toBe(200);
    measured.add('authGuest');
    expect((await expectExactQueries(db, GUEST_RENEWAL_BUDGET, guest)).status).toBe(200);

    const { session } = (await created.json()) as GuestResponse;
    const bearer = { Authorization: `Bearer ${session.token}` };
    const calls: Readonly<Record<string, () => Promise<Response>>> = {
      getMe: () => send('/me', bearer),
      updateMe: () => send('/me', bearer, 'PATCH', { dailyGoal: 'casual' }),
      putDevice: () =>
        send(`/devices/${pair.deviceId}`, bearer, 'PUT', {
          platform: 'ios',
          appVersion: '1.0.0',
          locale: 'en',
          timeZone: 'UTC',
          pushToken: null,
        }),
      getProgress: () => send('/me/progress?timeZone=UTC&utcOffsetMinutes=0', bearer),
    };
    for (const [name, call] of Object.entries(calls)) {
      const response = await expectExactQueries(db, HANDLER_BUDGETS[name] ?? 0, call);
      expect(response.status).toBeLessThan(300);
      measured.add(name);
    }
    expect(
      (
        await expectExactQueries(db, GET_SESSION_BUDGET, () =>
          send('/api/auth/get-session', bearer),
        )
      ).status,
    ).toBe(200);
  });

  it('on 100,000 guests, every identity lookup uses its key', async () => {
    await seedPlayers(createDb(db.pool), SEEDED);
    const owner = new Client({ connectionString: db.ownerUrl });
    await owner.connect();
    try {
      await owner.query(`
        INSERT INTO auth_users (name, email, email_verified, is_anonymous, player_id)
          SELECT 'Anonymous', 'temp-' || id || '@guest.invalid', false, true, id FROM players
          ON CONFLICT DO NOTHING;
        INSERT INTO auth_sessions (token, user_id, expires_at)
          SELECT encode(sha256(id::text::bytea), 'hex'), id, now() + interval '7 days' FROM auth_users ON CONFLICT DO NOTHING;
        INSERT INTO device_credentials (device_id, player_id, secret_hash)
          SELECT 'seed-' || id, id, sha256(id::text::bytea) FROM players ON CONFLICT DO NOTHING;
        INSERT INTO profiles (player_id, daily_goal)
          SELECT id, 'regular' FROM players ON CONFLICT DO NOTHING;
        ANALYZE auth_users, auth_sessions, device_credentials, profiles;`);
    } finally {
      await owner.end();
    }
    const player = '00000000-0000-7000-8000-000000054321';

    const bySession = await explainOf(db, {
      sql: 'SELECT user_id FROM auth_sessions WHERE token = $1',
      params: [createHash('sha256').update(player).digest('hex')],
    });
    expectIndexUsed(bySession, 'auth_sessions_token_key');
    const byCredential = await explainOf(db, {
      sql: `SELECT c.player_id, c.secret_hash, u.id FROM device_credentials c
              JOIN auth_users u ON u.player_id = c.player_id WHERE c.device_id = $1`,
      params: [`seed-${player}`],
    });
    expectIndexUsed(byCredential, 'device_credentials_pkey');
    expectIndexUsed(byCredential, 'auth_users_player_id_key');
    const byPlayer = await explainOf(db, {
      sql: `SELECT p.id, u.is_anonymous, f.daily_goal FROM players p
              JOIN auth_users u ON u.player_id = p.id JOIN profiles f ON f.player_id = p.id
             WHERE p.id = $1`,
      params: [player],
    });
    for (const index of ['players_pkey', 'auth_users_player_id_key', 'profiles_pkey']) {
      expectIndexUsed(byPlayer, index);
    }

    // The clean-up at a sign-in, as it was sent, while every session is live (ADR 0141).
    const send = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x39)));
    const pair = { deviceId: randomUUID(), deviceSecret: randomBytes(32).toString('base64url') };
    const { queries } = await countQueries(db, () => send('/auth/guest', {}, 'POST', pair));
    const sweep = queries.statements.find((text) => text.startsWith('delete from "auth_sessions"'));
    const expired = await explainOf(db, { sql: sweep ?? '', params: [100] });
    expectIndexUsed(expired, 'auth_sessions_expires_at_idx');
  });

  it('the catalogue keeps its budgets at a full page of 50 on 100,000 items, and walks its index', async () => {
    const owner = new Client({ connectionString: db.ownerUrl });
    await owner.connect();
    try {
      // 10,000 quizzes of three questions, one in ten on physics; 90,000 questions; 60 collections.
      await owner.query(`
        INSERT INTO staff (handle, role) VALUES ('seed', 'reviewer');
        INSERT INTO content_items (kind, id, created_at)
          SELECT CASE WHEN n <= 10000 THEN 'quiz' ELSE 'question' END, 'seed-' || n,
                 now() - n * interval '1 second'
            FROM generate_series(1, 100000) n;
        INSERT INTO content_items (kind, id)
          SELECT 'collection', 'seed-c-' || n FROM generate_series(1, 60) n;
        INSERT INTO content_versions (kind, id, version, file, file_hash)
          SELECT kind, id, 1, '{}', md5(id) FROM content_items;
        INSERT INTO content_publications (kind, id, version, published, reviewer)
          SELECT kind, id, 1, CASE kind
            WHEN 'quiz' THEN jsonb_build_object(
              'id', id, 'version', 1, 'title', 'Quiz ' || id, 'locale', 'en', 'domain', 'science',
              'topic', CASE WHEN id LIKE '%7' THEN 'physics' ELSE 'space' END,
              'questionRefs', (SELECT jsonb_agg(jsonb_build_object('id', 'seed-' || (10000 + q), 'version', 1))
                                 FROM generate_series(1, 3) q),
              'card', '{"questionCount":3,"estimatedSeconds":60,"difficulty":"medium","questionTypes":["true_false"],"regionTags":[]}'::jsonb)
            WHEN 'collection' THEN jsonb_build_object(
              'slug', id, 'version', 1, 'title', 'Collection ' || id,
              'quizzes', (SELECT jsonb_agg('seed-' || q) FROM generate_series(1, 60) q))
            ELSE '{}' END, 'seed'
            FROM content_items;
        ANALYZE content_items, content_versions, content_publications;`);
    } finally {
      await owner.end();
    }
    const send = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x36)));
    const physics = '/quizzes?domain=science&topic=physics&limit=50';
    const calls: Readonly<Record<string, readonly [path: string, items: number | undefined]>> = {
      getDomains: ['/domains', undefined],
      getTopic: ['/topics/physics', undefined],
      listQuizzes: [physics, 50],
      getQuiz: ['/quizzes/seed-7', undefined],
      listCollections: ['/collections?limit=50', 50],
      getCollection: ['/collections/seed-c-1?limit=50', 50],
    };
    let etag = '';
    for (const [name, [path, items]] of Object.entries(calls)) {
      const response = await expectExactQueries(db, HANDLER_BUDGETS[name] ?? 0, () => send(path));
      expect(response.status, name).toBe(200);
      const body = (await response.json()) as { items?: unknown[]; nextCursor?: string };
      expect(body.items?.length, name).toBe(items);
      if (items !== undefined) expect(body.nextCursor, name).toEqual(expect.any(String));
      etag = response.headers.get('etag') ?? '';
      measured.add(name);
    }
    // A 304 is the same read, and a signed-in caller adds only the reading of the session.
    const collection = () => send('/collections/seed-c-1?limit=50', { 'If-None-Match': etag });
    expect(
      (await expectExactQueries(db, HANDLER_BUDGETS.getCollection ?? 0, collection)).status,
    ).toBe(304);
    const pair = { deviceId: randomUUID(), deviceSecret: randomBytes(32).toString('base64url') };
    const { session } = (await (
      await send('/auth/guest', {}, 'POST', pair)
    ).json()) as GuestResponse;
    const signedIn = () => send(physics, { Authorization: `Bearer ${session.token}` });
    await expectExactQueries(db, (HANDLER_BUDGETS.listQuizzes ?? 0) + SIGNED_IN_EXTRA, signedIn);
    // A slug outside the taxonomy is answered without a scan: the limiter's statement only.
    for (const path of ['/quizzes?topic=no-such-topic', '/quizzes?domain=no-such-domain']) {
      const unknown = await expectExactQueries(db, 1, () => send(path));
      expect(await unknown.json(), path).toEqual({ items: [], nextCursor: null });
    }

    // The second page's statement, as the handler sent it: the keyset walks the catalogue's index
    // and reads each quiz's newest publication by its key.
    const first = (await (await send(physics)).json()) as { nextCursor: string };
    const [createdAt, id] = JSON.parse(
      Buffer.from(first.nextCursor, 'base64url').toString(),
    ) as string[];
    const { queries } = await countQueries(db, () => send(`${physics}&cursor=${first.nextCursor}`));
    const plan = await explainOf(db, {
      sql: queries.statements[1] ?? '',
      params: [
        'quiz',
        null,
        null,
        'science',
        'science',
        'physics',
        'physics',
        createdAt,
        createdAt,
        id,
        51,
      ],
    });
    expectIndexUsed(plan, 'content_items_kind_created_at_id_idx');
    expectIndexUsed(plan, 'content_publications_pkey');
  });

  it('a Global Daily session and its body keep their budgets, and the lookup uses its key on 100,000 sessions', async () => {
    // NOW is 2026-12-09T12:00Z, so that date is open (ADR 0119).
    const date = '2026-12-09';
    const token = 'budget-token-0000000000';
    const body = JSON.stringify({ ...globalDailySetFixture, date, contentVersion: token });
    await seedPlayers(createDb(db.pool), SEEDED);
    const owner = new Client({ connectionString: db.ownerUrl });
    await owner.connect();
    try {
      await owner.query(`
        INSERT INTO staff (handle, role) VALUES ('seed-daily', 'reviewer');
        INSERT INTO content_items (kind, id) VALUES ('daily', '${date}');
        INSERT INTO content_versions (kind, id, version, file, file_hash)
          VALUES ('daily', '${date}', 1, '{}', 'seed');
        INSERT INTO content_publications (kind, id, version, published, reviewer)
          VALUES ('daily', '${date}', 1, $body$${body}$body$, 'seed-daily');
        INSERT INTO sessions (player_id, source, mode, local_date, content_version, expires_at)
          SELECT id, 'global_daily', 'standard', '${date}', '${token}', now() FROM players;
        INSERT INTO completions (session_id, player_id, idempotency_key, request_hash, engine_version,
            completed_at, received_at, credited_date, daily_date, total_points, ranked, signals, answers, result)
          SELECT id, player_id, 'key', 'hash', 1, now(), now(), '${date}', '${date}',
                 hashtext(id::text) & 1023, true, '{}', '[]', '{}' FROM sessions;
        INSERT INTO xp_events (player_id, session_id, local_date, amount)
          SELECT player_id, id, local_date, 22 FROM sessions;
        INSERT INTO streak_days (player_id, session_id, local_date)
          SELECT player_id, id, local_date FROM sessions;
        ANALYZE sessions, xp_events, streak_days;`);
      // As autovacuum leaves it, so a count can be answered from the index alone.
      await owner.query('VACUUM ANALYZE completions');
    } finally {
      await owner.end();
    }
    const send = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x37)));
    const pair = { deviceId: randomUUID(), deviceSecret: randomBytes(32).toString('base64url') };
    const { session } = (await (
      await send('/auth/guest', {}, 'POST', pair)
    ).json()) as GuestResponse;
    const bearer = { Authorization: `Bearer ${session.token}` };
    const create = () => send('/sessions', bearer, 'POST', { source: 'global_daily', date });

    const created = await expectExactQueries(db, HANDLER_BUDGETS.createSession ?? 0, create);
    expect(created.status).toBe(200);
    measured.add('createSession');
    expect((await expectExactQueries(db, EXISTING_SESSION_BUDGET, create)).status).toBe(200);
    const served = await expectExactQueries(db, HANDLER_BUDGETS.getGlobalDailySet ?? 0, () =>
      send(`/daily/global/${date}/${token}`),
    );
    expect(served.status).toBe(200);
    measured.add('getGlobalDailySet');

    const { id } = (await created.json()) as Session;
    const keyed = { ...bearer, 'Idempotency-Key': randomUUID() };
    const complete = () => send(`/sessions/${id}/complete`, keyed, 'POST', completionFixture);
    const { result: completed, queries } = await countQueries(db, complete);
    expect(queries.statements).toHaveLength(HANDLER_BUDGETS.completeSession ?? 0);
    expect(completed.status).toBe(200);
    measured.add('completeSession');
    const replayed = await expectExactQueries(db, REPLAYED_COMPLETION_BUDGET, complete);
    expect(await replayed.json()).toEqual(await completed.json());
    expect((await expectExactQueries(db, COMPLETED_SESSION_BUDGET, create)).status).toBe(200);

    // The reads of a completion that grow with players and days, as the handler sent them.
    const sent = (part: string) => queries.statements.find((text) => text.includes(part)) ?? '';
    const percentile = await explainOf(db, { sql: sent('FILTER'), params: [900, date] });
    expectIndexUsed(percentile, 'completions_daily_date_total_points_idx');
    const seeded = '00000000-0000-7000-8000-000000054321';
    const progress = await explainOf(db, {
      sql: sent('json_agg'),
      params: [seeded, date, seeded, seeded],
    });
    const lookup = await explainOf(db, {
      sql: sent('left join "completions"'),
      params: [seeded, id],
    });
    expectIndexUsed(lookup, 'completions_pkey');
    expectIndexUsed(progress, 'xp_events_player_id_local_date_idx');
    expectIndexUsed(progress, 'streak_days_player_id_local_date_key');

    const plan = await explainOf(db, {
      sql: `SELECT id FROM sessions WHERE player_id = $1 AND source = $2 AND local_date = $3`,
      params: ['00000000-0000-7000-8000-000000054321', 'global_daily', date],
    });
    expectIndexUsed(plan, 'sessions_player_source_date_key');
  });

  it('a quiz session keeps its budgets, and its lookup uses its key on 100,000 quiz sessions', async () => {
    await seedPlayers(createDb(db.pool), SEEDED);
    const content = publisher(db);
    await content.addStaff();
    const ids = ['budget-1', 'budget-2', 'budget-3', 'budget-4', 'budget-5'];
    for (const id of ids) await content.question(id);
    await content.quiz('budget-quiz', { topic: 'physics', questions: ids });
    const owner = new Client({ connectionString: db.ownerUrl });
    await owner.connect();
    try {
      await owner.query(`
        INSERT INTO sessions (player_id, source, mode, quiz_id, quiz_version, question_pins, expires_at)
          SELECT id, 'quiz', 'standard', 'budget-quiz', 1, '{}', now() FROM players;
        ANALYZE sessions;`);
    } finally {
      await owner.end();
    }
    const send = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x38)));
    const pair = { deviceId: randomUUID(), deviceSecret: randomBytes(32).toString('base64url') };
    const { session } = (await (
      await send('/auth/guest', {}, 'POST', pair)
    ).json()) as GuestResponse;
    const bearer = { Authorization: `Bearer ${session.token}` };
    const create = (mode: PlayMode) => () =>
      send('/sessions', bearer, 'POST', { source: 'quiz', quizId: 'budget-quiz', mode });
    const complete = async (created: Response) => {
      const { id } = (await created.json()) as Session;
      const keyed = { ...bearer, 'Idempotency-Key': randomUUID() };
      return () =>
        send(`/sessions/${id}/complete`, keyed, 'POST', {
          ...completionFixture,
          answers: ids.map((questionId) => ({
            questionId,
            answer: { type: 'true_false', response: { value: true } },
            elapsedMs: 5_000,
            timed: true,
            pausedMs: 0,
          })),
        });
    };

    const refused = await expectExactQueries(db, REFUSED_PRACTICE_BUDGET, create('practice'));
    expect(refused.status).toBe(409);
    const { result: first, queries } = await countQueries(db, create('standard'));
    expect(queries.statements).toHaveLength(NEW_QUIZ_SESSION_BUDGET);
    expect(first.status).toBe(200);
    const held = await expectExactQueries(db, HELD_QUIZ_SESSION_BUDGET, create('standard'));
    expect(held.status).toBe(200);
    const done = await expectExactQueries(db, QUIZ_COMPLETION_BUDGET, await complete(first));
    expect(done.status).toBe(200);
    const replay = await expectExactQueries(db, NEW_QUIZ_SESSION_BUDGET, create('practice'));
    const replayed = await expectExactQueries(db, REPLAY_COMPLETION_BUDGET, await complete(replay));
    expect(replayed.status).toBe(200);

    const plan = await explainOf(db, {
      sql: queries.statements.find((text) => text.includes('distinct on')) ?? '',
      params: ['00000000-0000-7000-8000-000000054321', 'budget-quiz'],
    });
    expectIndexUsed(plan, 'sessions_player_id_quiz_id_attempt_key');
  });

  it('negative control: a second statement in getConfig breaks its budget', async () => {
    const store = await sweptStore(db.pool, Buffer.alloc(32, 0x34));
    // A store that sends one statement more, as an N+1 in a handler would.
    const chatty: RateLimitStore = {
      hit: async (...args) => {
        await db.pool.query('SELECT 1');
        return store.hit(...args);
      },
    };
    const get = appOn(chatty);
    const budget = HANDLER_BUDGETS.getConfig ?? 0;

    await expect(expectExactQueries(db, budget, () => get('/config'))).rejects.toThrow(
      `a budget of ${String(budget)}: expected [ 'SELECT 1', …(1) ] to have a length of 1 but got 2`,
    );
  });

  // Last in the file: a row that no test above measured is a budget nobody holds.
  it('every handler budget is measured by a test in this file', () => {
    expect(Object.keys(HANDLER_BUDGETS).filter((name) => !measured.has(name))).toEqual([]);
  });
});

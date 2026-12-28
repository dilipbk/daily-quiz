import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { GuestResponse } from '@repo/contracts';
import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createDb } from '../src/db/client.ts';
import { createAuth } from '../src/identity/index.ts';
import { startServer } from '../src/server.ts';
import { countQueries, inParallel, useTestDatabase, waitingOnLock } from './db/harness.ts';
import { answersIn, open } from './sockets.ts';
import { NOW, problemIn, recordingLogger, recordingReporter } from './support.ts';

// Guest identity (roadmap §4.3, ADR 0106): the guest account is the account, and the device's
// secret can always start another session for it.
const db = useTestDatabase();

const SECRET = Buffer.alloc(32, 0x61).toString('base64url');

function api(options: Partial<Parameters<typeof createApp>[0]> = {}, pool = db.pool) {
  const drizzle = createDb(pool);
  const logger = options.logger ?? recordingLogger();
  const auth = createAuth({ db: drizzle, secret: SECRET, logger });
  const work: Promise<void>[] = [];
  const app = createApp({
    commit: 'abc1234',
    now: () => NOW,
    logger,
    background: (started) => work.push(started),
    identity: { db: drizzle, auth, ready: () => true },
    ...options,
  });
  const send = (method: string, path: string, body?: unknown, token?: string) =>
    Promise.resolve(
      app.request(path, {
        method,
        headers: {
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  /** Resolves once the work that no answer waits for has ended. */
  const settled = () => Promise.all(work);
  return { send, auth, app, settled };
}

/** A pair as a device makes one: an id, and 32 random bytes in base64url. */
function credential() {
  return { deviceId: randomUUID(), deviceSecret: randomBytes(32).toString('base64url') };
}

async function guest(
  send: ReturnType<typeof api>['send'],
  pair: ReturnType<typeof credential>,
): Promise<GuestResponse> {
  const response = await send('POST', '/auth/guest', pair);
  expect(response.status).toBe(200);
  return (await response.json()) as GuestResponse;
}

async function asOwner<T extends object>(sql: string, values: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: db.ownerUrl });
  await client.connect();
  try {
    return (await client.query<T>(sql, values)).rows;
  } finally {
    await client.end();
  }
}

/** What the database holds of a session token. */
const hashOf = (token: string) => createHash('sha256').update(token).digest('hex');

async function playerIdOf(send: ReturnType<typeof api>['send'], token: string): Promise<unknown> {
  const response = await send('GET', '/me', undefined, token);
  expect(response.status).toBe(200);
  return ((await response.json()) as { playerId: unknown }).playerId;
}

describe('POST /auth/guest', () => {
  it('ONB-02: the first call with a device credential creates a guest player, on the regular daily goal', async () => {
    const { send } = api();

    const created = await guest(send, credential());

    expect(created.isNew).toBe(true);
    expect(created.serverTime).toBe(new Date(NOW).toISOString());
    expect(Date.parse(created.session.expiresAt)).toBeGreaterThan(Date.now() + 6 * 86_400_000);
    const me = await send('GET', '/me', undefined, created.session.token);
    expect(await me.json()).toEqual({
      playerId: created.playerId,
      kind: 'guest',
      dailyGoal: 'regular',
      createdAt: expect.any(String) as unknown,
    });
  });

  it('ONB-02, SEC-02: a guest whose session has expired gets a new one from the device secret and keeps the same player_id', async () => {
    const { send } = api();
    const pair = credential();
    const first = await guest(send, pair);
    await asOwner(
      `UPDATE auth_sessions SET expires_at = now() - interval '1 second' WHERE token = $1`,
      [hashOf(first.session.token)],
    );

    const expired = await send('GET', '/me', undefined, first.session.token);
    expect(expired.status).toBe(401);
    expect((await problemIn(expired)).code).toBe('unauthenticated');

    const second = await guest(send, pair);
    expect(second.isNew).toBe(false);
    expect(second.playerId).toBe(first.playerId);
    expect(second.session.token).not.toBe(first.session.token);
    expect(await playerIdOf(send, second.session.token)).toBe(first.playerId);
  });

  it('SEC-02: a revoked session is refused at once, and the device secret starts another for the same player', async () => {
    const { send, auth } = api();
    const pair = credential();
    const first = await guest(send, pair);

    await (await auth.$context).internalAdapter.deleteSession(hashOf(first.session.token));

    expect((await send('GET', '/me', undefined, first.session.token)).status).toBe(401);
    const second = await guest(send, pair);
    expect(await playerIdOf(send, second.session.token)).toBe(first.playerId);
  });

  it('SEC-02: a known device id with another secret is refused and nothing is made', async () => {
    const { send } = api();
    const pair = credential();
    await guest(send, pair);
    const [before] = await asOwner<{ n: number }>('SELECT count(*)::int AS n FROM auth_sessions');

    const refused = await send('POST', '/auth/guest', {
      ...pair,
      deviceSecret: credential().deviceSecret,
    });

    expect(refused.status).toBe(401);
    expect((await problemIn(refused)).code).toBe('device_credential_invalid');
    expect(await asOwner('SELECT count(*)::int AS n FROM auth_sessions')).toEqual([before]);
  });

  it('SEC-02: the database holds the device secret only as its SHA-256', async () => {
    const { send } = api();
    const pair = credential();
    await guest(send, pair);

    const [row] = await asOwner<{ secret_hash: Buffer }>(
      'SELECT secret_hash FROM device_credentials WHERE device_id = $1',
      [pair.deviceId],
    );

    expect(row?.secret_hash).toEqual(createHash('sha256').update(pair.deviceSecret).digest());
  });

  it('SEC-02: the database holds a session token only as its SHA-256, which opens no session', async () => {
    const { send } = api();
    const { playerId, session } = await guest(send, credential());

    const stored = await asOwner<{ token: string }>(
      `SELECT s.token FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id
        WHERE u.player_id = $1`,
      [playerId],
    );
    expect(stored).toEqual([{ token: hashOf(session.token) }]);

    // What a reader of the table could send, in each place a token is read.
    const held = hashOf(session.token);
    expect((await send('GET', '/me', undefined, held)).status).toBe(401);
    const theirs = await send('GET', '/api/auth/get-session', undefined, held);
    expect(await theirs.json()).toBeNull();
    const own = await send('GET', '/api/auth/get-session', undefined, session.token);
    expect(await own.json()).toMatchObject({ user: { playerId } });
  });

  it('SEC-02: a session cookie signed with the secret opens no session: only the bearer token does', async () => {
    const { send, app } = api();
    const { session } = await guest(send, credential());
    const held = hashOf(session.token);
    const signature = createHmac('sha256', SECRET).update(held).digest('base64');
    const cookie = `better-auth.session_token=${encodeURIComponent(`${held}.${signature}`)}`;
    const get = (path: string) =>
      app.request(path, { headers: { Cookie: cookie, Authorization: 'none' } });

    expect((await get('/me')).status).toBe(401);
    expect(await (await get('/api/auth/get-session')).json()).toBeNull();
  });

  it('SEC-02: the database refuses a session token that is not a hash', async () => {
    const { send } = api();
    const { playerId } = await guest(send, credential());
    await expect(
      asOwner(
        `INSERT INTO auth_sessions (token, user_id, expires_at)
           SELECT $1, id, now() FROM auth_users WHERE player_id = $2`,
        ['Zm9vYmFyZm9vYmFyZm9vYmFyZm9vYmFy', playerId],
      ),
    ).rejects.toMatchObject({ constraint: 'auth_sessions_token_check' });
  });

  it('SEC-02: a session from before tokens were hashed stays open through the migration', async () => {
    const { send } = api();
    const { playerId } = await guest(send, credential());
    const migrations = new URL('../migrations/', import.meta.url);
    const file = readdirSync(migrations).find((name) => name.endsWith('_hash-session-tokens.sql'));
    const [up = ''] = readFileSync(new URL(file ?? '', migrations), 'utf8').split('-- Down');
    const token = 'Zm9vYmFyZm9vYmFyZm9vYmFyZm9vYmFy';
    await asOwner('ALTER TABLE auth_sessions DROP CONSTRAINT auth_sessions_token_check');
    await asOwner(
      `INSERT INTO auth_sessions (token, user_id, expires_at)
         SELECT $1, id, now() + interval '1 day' FROM auth_users WHERE player_id = $2`,
      [token, playerId],
    );

    // Several statements in one query run in one transaction, as the migrate command runs them.
    await asOwner(up);

    expect(await playerIdOf(send, token)).toBe(playerId);
    expect((await send('GET', '/me', undefined, hashOf(token))).status).toBe(401);
  });

  it('ONB-02: 50 parallel calls with one credential make one player, with one user, credential and profile', async () => {
    const pair = credential();
    const [before] = await asOwner<{ n: number }>('SELECT count(*)::int AS n FROM players');

    const { send } = api();
    const answers = await inParallel(50, async () => {
      const response = await send('POST', '/auth/guest', pair);
      return (await response.json()) as GuestResponse;
    });

    expect(new Set(answers.map((answer) => answer.playerId)).size).toBe(1);
    expect(answers.filter((answer) => answer.isNew)).toHaveLength(1);
    expect(await asOwner('SELECT count(*)::int AS n FROM players')).toEqual([
      { n: (before?.n ?? 0) + 1 },
    ]);
    for (const table of ['auth_users', 'device_credentials', 'profiles']) {
      expect(
        await asOwner(`SELECT count(*)::int AS n FROM ${table} WHERE player_id = $1`, [
          answers[0]?.playerId,
        ]),
      ).toEqual([{ n: 1 }]);
    }
  });

  it('SEC-02: wrong secrets for a device id are refused, 429 from the 11th in ten minutes, and never stop its holder renewing', async () => {
    const { send } = api();
    const pair = credential();
    await guest(send, pair);
    const wrong = () =>
      send('POST', '/auth/guest', { ...pair, deviceSecret: credential().deviceSecret });

    for (let attempt = 0; attempt < 10; attempt += 1) expect((await wrong()).status).toBe(401);
    const limited = await wrong();
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).not.toBeNull();

    // The holder's own calls are not counted against the device, before or after the guesses.
    for (let call = 0; call < 12; call += 1) expect((await guest(send, pair)).isNew).toBe(false);
  });

  it('SEC-02: two parallel first calls for one device id with different secrets make one player, and the other is refused', async () => {
    const { send } = api();
    const deviceId = randomUUID();

    const answers = await inParallel(2, async () => {
      const response = await send('POST', '/auth/guest', { ...credential(), deviceId });
      return response.status;
    });

    expect(answers.sort()).toEqual([200, 401]);
    expect(
      await asOwner('SELECT count(*)::int AS n FROM device_credentials WHERE device_id = $1', [
        deviceId,
      ]),
    ).toEqual([{ n: 1 }]);
    expect(await asOwner('SELECT count(*)::int AS n FROM players')).toEqual(
      await asOwner('SELECT count(*)::int AS n FROM device_credentials'),
    );
  });

  it('SEC-02: a database error on a request that carries a session token or a device secret reports neither', async () => {
    const logger = recordingLogger();
    const reporter = recordingReporter();
    const { send } = api({ logger, reporter });
    const pair = credential();
    const { session } = await guest(send, pair);

    await asOwner('REVOKE SELECT ON auth_sessions, device_credentials FROM app_runtime');
    try {
      expect((await send('GET', '/me', undefined, session.token)).status).toBe(500);
      expect((await send('GET', '/api/auth/get-session', undefined, session.token)).status).toBe(
        500,
      );
      expect((await send('POST', '/auth/guest', pair)).status).toBe(500);
    } finally {
      await asOwner('GRANT SELECT ON auth_sessions, device_credentials TO app_runtime');
    }

    expect(reporter.reported.length).toBeGreaterThan(0);
    const written = JSON.stringify([
      logger.logged,
      reporter.reported.map(({ error, context }) => [error, String(error), context]),
    ]);
    expect(written).not.toContain(session.token);
    expect(written).not.toContain(pair.deviceSecret);
    const fromLibrary = logger.logged.filter(({ msg }) => msg.startsWith('auth:'));
    expect(fromLibrary.length).toBeGreaterThan(0);
    expect(new Set(fromLibrary.map(({ msg }) => msg))).toEqual(
      new Set(['auth: the library reported an error']),
    );
  });

  it('SEC-02: the device secret and the session token never reach the logs or the error reporter', async () => {
    const logger = recordingLogger();
    const reporter = recordingReporter();
    const { send } = api({ logger, reporter });
    const pair = credential();

    const created = await guest(send, pair);
    const renewed = await guest(send, pair);
    const wrong = credential().deviceSecret;
    await send('POST', '/auth/guest', { ...pair, deviceSecret: wrong });
    const short = 'short-secret-0123456789';
    await send('POST', '/auth/guest', { ...pair, deviceSecret: short });
    await send('GET', '/me', undefined, 'no-such-session-token-0123456789');

    const written = JSON.stringify([logger.logged, reporter.reported]);
    for (const secret of [
      pair.deviceSecret,
      wrong,
      short,
      created.session.token,
      renewed.session.token,
    ]) {
      expect(written).not.toContain(secret);
    }
    expect(logger.logged.length).toBeGreaterThan(0);
  });
});

describe('SEC-02: a guest sign-in clears expired sessions (ADR 0141)', () => {
  /** A guest signed in on `server` who also has `n` sessions that expired an hour ago. */
  async function guestWithExpired(server: ReturnType<typeof api>, n: number) {
    const pair = credential();
    const signedIn = await guest(server.send, pair);
    // Its own sweep, which must not meet the rows added next.
    await server.settled();
    await asOwner(
      `INSERT INTO auth_sessions (token, user_id, expires_at)
       SELECT encode(sha256(gen_random_uuid()::text::bytea), 'hex'), user_id, now() - interval '1 hour'
         FROM auth_sessions, generate_series(1, $2) WHERE token = $1`,
      [hashOf(signedIn.session.token), n],
    );
    return { ...signedIn, pair };
  }

  const expiredLeft = async () => {
    const [row] = await asOwner<{ n: number }>(
      'SELECT count(*)::int AS n FROM auth_sessions WHERE expires_at < now()',
    );
    return row?.n;
  };

  /** Runs `run` while another transaction holds every expired row, until `run` calls `release`. */
  async function whileHeld(run: (release: () => Promise<unknown>) => Promise<void>) {
    const owner = new Client({ connectionString: db.ownerUrl });
    await owner.connect();
    try {
      await owner.query('BEGIN');
      await owner.query('SELECT 1 FROM auth_sessions WHERE expires_at < now() FOR UPDATE');
      await run(() => owner.query('ROLLBACK'));
    } finally {
      await owner.end();
    }
  }
  const SWEEP = 'delete from "auth_sessions"%';

  it('expired rows go, whoever they belonged to, and live ones stay', async () => {
    const server = api();
    const first = await guestWithExpired(server, 3);

    const second = await guest(server.send, credential());
    await server.settled();

    expect(await expiredLeft()).toBe(0);
    expect(await playerIdOf(server.send, first.session.token)).toBe(first.playerId);
    expect(await playerIdOf(server.send, second.session.token)).toBe(second.playerId);
  });

  it('one sign-in deletes 100 at most, so a backlog goes over several', async () => {
    const server = api();
    const { pair } = await guestWithExpired(server, 250);

    const left: unknown[] = [];
    for (let i = 0; i < 3; i += 1) {
      await guest(server.send, pair);
      await server.settled();
      left.push(await expiredLeft());
    }

    expect(left).toEqual([150, 50, 0]);
  });

  it('two servers that sweep the same rows at once clear them, lose no live session and log nothing', async () => {
    const logger = recordingLogger();
    const one = api({ logger });
    const two = api({ logger }, db.createPool());
    const { pair, playerId } = await guestWithExpired(one, 100);
    const signedIn: GuestResponse[] = [];

    await whileHeld(async (release) => {
      signedIn.push(await guest(one.send, pair), await guest(two.send, pair));
      await waitingOnLock(db, SWEEP, 2);
      await release();
      await Promise.all([one.settled(), two.settled()]);
    });

    expect(await expiredLeft()).toBe(0);
    for (const { session } of signedIn) {
      expect(await playerIdOf(one.send, session.token)).toBe(playerId);
    }
    expect(logger.logged.filter(({ level }) => level !== 'info')).toEqual([]);
  });

  it('a sweep that is stuck holds up no sign-in, and no second one starts beside it', async () => {
    const server = api();
    const { pair } = await guestWithExpired(server, 1);

    const { queries } = await countQueries(db, () =>
      whileHeld(async (release) => {
        await guest(server.send, pair);
        await waitingOnLock(db, SWEEP);
        await guest(server.send, pair);
        await release();
        await server.settled();
      }),
    );

    expect(queries.statements.filter((text) => text.startsWith('delete'))).toHaveLength(1);
    expect(await expiredLeft()).toBe(0);
  });

  it('a sweep that fails fails no sign-in, is logged without a value, and the next one runs', async () => {
    const logger = recordingLogger();
    const server = api({ logger });
    const { pair } = await guestWithExpired(server, 1);
    await asOwner('REVOKE DELETE ON auth_sessions FROM app_runtime');
    try {
      await guest(server.send, pair);
      await server.settled();
    } finally {
      await asOwner('GRANT DELETE ON auth_sessions TO app_runtime');
    }

    expect(logger.logged.filter(({ level }) => level !== 'info')).toEqual([
      {
        level: 'warn',
        msg: 'sign-in sweep failed',
        fields: { error: 'Error', sqlstate: '42501' },
      },
    ]);
    await guest(server.send, pair);
    await server.settled();
    expect(await expiredLeft()).toBe(0);
  });
});

const device = {
  platform: 'android',
  appVersion: '1.2.3',
  locale: 'en-GB',
  timeZone: 'Asia/Kathmandu',
  pushToken: null,
};

describe('the player routes', () => {
  it('roadmap §4.3: PATCH /me changes the daily goal, for this player only', async () => {
    const { send } = api();
    const mine = await guest(send, credential());
    const other = await guest(send, credential());

    const changed = await send('PATCH', '/me', { dailyGoal: 'serious' }, mine.session.token);

    expect(changed.status).toBe(200);
    expect(await changed.json()).toMatchObject({ playerId: mine.playerId, dailyGoal: 'serious' });
    const theirs = await send('GET', '/me', undefined, other.session.token);
    expect(await theirs.json()).toMatchObject({ playerId: other.playerId, dailyGoal: 'regular' });
  });

  it('roadmap §4.3: PUT /devices/:deviceId registers the device, then replaces what is known of it', async () => {
    const { send } = api();
    const pair = credential();
    const { session, playerId } = await guest(send, pair);
    const path = `/devices/${pair.deviceId}`;

    expect((await send('PUT', path, device, session.token)).status).toBe(204);
    const again = { ...device, appVersion: '1.2.4', pushToken: 'ExponentPushToken[fixture]' };
    expect((await send('PUT', path, again, session.token)).status).toBe(204);

    expect(
      await asOwner(
        'SELECT player_id, platform, app_version, locale, time_zone, push_token FROM devices WHERE id = $1',
        [pair.deviceId],
      ),
    ).toEqual([
      {
        player_id: playerId,
        platform: 'android',
        app_version: '1.2.4',
        locale: 'en-GB',
        time_zone: 'Asia/Kathmandu',
        push_token: 'ExponentPushToken[fixture]',
      },
    ]);
  });

  it('roadmap §4.3: a device whose credential moved to another player is registered to that player', async () => {
    const { send } = api();
    const pair = credential();
    const first = await guest(send, pair);
    expect(
      (await send('PUT', `/devices/${pair.deviceId}`, device, first.session.token)).status,
    ).toBe(204);
    const second = await guest(send, credential());

    // What linking will do (BE-16): the credential now opens the second player.
    await asOwner('UPDATE device_credentials SET player_id = $1 WHERE device_id = $2', [
      second.playerId,
      pair.deviceId,
    ]);
    expect(
      (await send('PUT', `/devices/${pair.deviceId}`, device, second.session.token)).status,
    ).toBe(204);

    expect(await asOwner('SELECT player_id FROM devices WHERE id = $1', [pair.deviceId])).toEqual([
      { player_id: second.playerId },
    ]);
  });

  it("roadmap §7: another player's device id is refused, and so is one no device holds", async () => {
    const { send } = api();
    const theirs = credential();
    await guest(send, theirs);
    const mine = await guest(send, credential());

    for (const deviceId of [theirs.deviceId, randomUUID()]) {
      const refused = await send('PUT', `/devices/${deviceId}`, device, mine.session.token);
      expect(refused.status).toBe(403);
      expect((await problemIn(refused)).code).toBe('forbidden');
    }
    expect(await asOwner('SELECT 1 FROM devices WHERE id = $1', [theirs.deviceId])).toEqual([]);
  });

  it('roadmap §7: 20 parallel registrations of one device leave one row', async () => {
    const { send } = api();
    const pair = credential();
    const { session } = await guest(send, pair);

    const statuses = await inParallel(20, async () => {
      const response = await send('PUT', `/devices/${pair.deviceId}`, device, session.token);
      return response.status;
    });

    expect(new Set(statuses)).toEqual(new Set([204]));
    expect(
      await asOwner('SELECT count(*)::int AS n FROM devices WHERE id = $1', [pair.deviceId]),
    ).toEqual([{ n: 1 }]);
  });

  it('SEC-02: a player route with no session, or one that was never issued, answers 401', async () => {
    const { send } = api();

    expect((await send('GET', '/me')).status).toBe(401);
    expect(
      (await send('GET', '/me', undefined, randomBytes(24).toString('base64url'))).status,
    ).toBe(401);
  });

  it('ADR 0092: a request that needs the database answers 503 until the role check has answered', async () => {
    const drizzle = createDb(db.pool);
    let ready = false;
    const auth = createAuth({ db: drizzle, secret: SECRET, logger: recordingLogger() });
    const { send } = api({ identity: { db: drizzle, auth, ready: () => ready } });

    const early = await send('POST', '/auth/guest', credential());
    expect(early.status).toBe(503);
    expect(early.headers.get('retry-after')).toBe('30');
    expect((await send('GET', '/me', undefined, 'any-token-at-all-0123456789')).status).toBe(503);
    expect((await send('GET', '/config')).status).toBe(200);

    ready = true;
    expect((await send('POST', '/auth/guest', credential())).status).toBe(200);
  });
});

describe("Better Auth's routes (ADR 0107)", () => {
  it('GET /api/auth/get-session answers the session of a bearer token, and null without one', async () => {
    const { send } = api();
    const { session, playerId } = await guest(send, credential());

    const found = await send('GET', '/api/auth/get-session', undefined, session.token);

    expect(found.status).toBe(200);
    expect(found.headers.get('cache-control')).toBe('no-store');
    expect(await found.json()).toMatchObject({
      session: { token: hashOf(session.token) },
      user: { isAnonymous: true, playerId },
    });
    expect(await (await send('GET', '/api/auth/get-session')).json()).toBeNull();
  });

  it('refuses a target with a user name and password, as every other route does', async () => {
    const reporter = recordingReporter();
    const { app } = api({ reporter });
    const server = await startServer(app.fetch, { port: 0, hostname: '127.0.0.1' });
    try {
      const caller = await open(server.port, { halfOpen: false });
      caller.socket.write(
        'GET http://user:secret@localhost/api/auth/get-session HTTP/1.1\r\n' +
          'Host: localhost\r\nConnection: close\r\n\r\n',
      );
      await caller.closed;
      expect(answersIn(caller).statuses).toEqual(['HTTP/1.1 400']);
      expect(reporter.reported).toEqual([]);
    } finally {
      await server.stop(0);
    }
  });

  it.each([
    ['POST', '/api/auth/sign-in/anonymous'],
    ['POST', '/api/auth/sign-out'],
    ['POST', '/api/auth/update-user'],
    ['POST', '/api/auth/delete-anonymous-user'],
    ['POST', '/api/auth/get-session'],
    ['GET', '/api/auth/list-sessions'],
    ['GET', '/api/auth/no-such-route'],
  ])('only get-session is served: %s %s answers 404 and makes nothing', async (method, path) => {
    const { send } = api();
    const { session } = await guest(send, credential());
    const [before] = await asOwner<{ n: number }>('SELECT count(*)::int AS n FROM auth_users');

    const response = await send(method, path, method === 'POST' ? {} : undefined, session.token);

    expect(response.status).toBe(404);
    expect((await problemIn(response)).code).toBe('not_found');
    expect(await asOwner('SELECT count(*)::int AS n FROM auth_users')).toEqual([before]);
    expect((await send('GET', '/me', undefined, session.token)).status).toBe(200);
  });
});

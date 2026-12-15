import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadContentFolder } from '@repo/content-tools/node';
import type { ContentFolder } from '@repo/content-tools/node';
import { dailySetSchema, sessionSchema } from '@repo/contracts';
import type { GuestResponse, Session } from '@repo/contracts';
import { parseLocalDate } from '@repo/game-rules';
import { Client } from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import {
  approveVersion,
  importBank,
  memoryMediaStore,
  publishDaily,
  publishQuestion,
  retireItem,
} from '../src/content/index.ts';
import { createDb } from '../src/db/client.ts';
import type { Pool } from '../src/db/pool.ts';
import { createAuth } from '../src/identity/index.ts';
import { silentLogger } from '../src/observability/log.ts';
import { inParallel, useTestDatabase } from './db/harness.ts';
import { NOW, problemIn } from './support.ts';

// BE-05, ADR 0119: a player's session of a Global Daily is got or created on a unique key, and
// the daily's body is served unchanged for its date and content version.
const db = useTestDatabase();

// 2026-12-09T11:00Z: the dates open are the 8th to the 11th, and the 8th closes in an hour.
const AT = NOW - 3_600_000;
const TODAY = '2026-12-09';
const TOMORROW = '2026-12-10';
const NO_DAILY = '2026-12-08';
const PAST_WINDOW = '2026-12-12';
const BEFORE_WINDOW = '2026-12-07';
const CORRECTED = '2026-12-11';
const YEAR_50 = '0050-01-01';
const SECRET = Buffer.alloc(32, 0x62).toString('base64url');
const reviewer = 'example-reviewer';
const today = parseLocalDate(TODAY);
const bats = 'example-bats-eyesight';
const questions = [
  'example-players-per-side',
  'example-romeo-and-juliet-author',
  'example-statue-of-liberty-gift',
  'example-prime-meridian',
  'example-how-plants-make-sugar',
  bats,
  'example-outer-planets-order',
  'example-temperature-base-unit',
];
const staffDeps = () => ({
  db: createDb(db.staffPool),
  media: memoryMediaStore(),
  mediaBaseUrl: 'https://media.example.com',
});

/** Stores the daily of `date` past the import, publishes it and answers its token. */
async function publish(date: string): Promise<string> {
  await db.pool.query(
    `INSERT INTO content_items (kind, id) VALUES ('daily', $1) ON CONFLICT DO NOTHING`,
    [date],
  );
  await db.pool.query(
    `INSERT INTO content_versions (kind, id, version, file, file_hash) VALUES ('daily', $1, 1, $2::text::jsonb, md5($2::text))`,
    [date, JSON.stringify({ date, drafter: { person: 'example-drafter' }, questions })],
  );
  const { stored } = await publishDaily(staffDeps(), { id: date, version: 1, reviewer, today });
  return stored.contentVersion;
}

let bank: ContentFolder;

/** Imports the example bank, its daily moved to CORRECTED, as staff edit it; what was added. */
async function importBankWith({ batsKey = false, revision = '' } = {}) {
  const files = bank.files.map((file) => {
    if (file.kind === 'daily') {
      const text = file.text.replace('2027-01-04', CORRECTED) + revision;
      return { ...file, path: `dailies/${CORRECTED}.yaml`, text };
    }
    return file.path.endsWith(`/${bats}.yaml`)
      ? { ...file, text: file.text.replace('value: false', `value: ${String(batsKey)}`) }
      : file;
  });
  return (await importBank(createDb(db.pool), { ...bank, files }, today)).added;
}

/** The answer key of the bats question in CORRECTED's body under this content version. */
async function batsKeyIn(contentVersion: string): Promise<unknown> {
  const response = await send('GET', `/daily/global/${CORRECTED}/${contentVersion}`);
  const body = dailySetSchema.parse(await response.json());
  return body.questions.find(({ id }) => id === bats)?.question.key;
}

/** The real app on its own pool, as one machine of the API. */
function api(pool: Pool = db.pool) {
  const drizzle = createDb(pool);
  const auth = createAuth({ db: drizzle, secret: SECRET, logger: silentLogger });
  const app = createApp({
    commit: 'abc1234',
    now: () => AT,
    identity: { db: drizzle, auth, ready: () => true },
  });
  return (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    Promise.resolve(
      app.request(path, {
        method,
        headers: {
          ...headers,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
}

// Built in beforeAll: the test database is ready only inside a test.
let send: ReturnType<typeof api>;

/** A new guest's bearer header. Each test has its own player, and so its own rate limit. */
async function player(): Promise<Record<string, string>> {
  const pair = { deviceId: randomUUID(), deviceSecret: randomBytes(32).toString('base64url') };
  const response = await send('POST', '/auth/guest', pair);
  expect(response.status).toBe(200);
  const { session } = (await response.json()) as GuestResponse;
  return { Authorization: `Bearer ${session.token}` };
}

const create = (bearer: Record<string, string>, date: string, on = send) =>
  on('POST', '/sessions', { source: 'global_daily', date }, bearer);

type DailySession = Extract<Session, { source: 'global_daily' }>;

async function session(
  bearer: Record<string, string>,
  date: string,
  on = send,
): Promise<DailySession> {
  const response = await create(bearer, date, on);
  expect(response.status).toBe(200);
  const made = sessionSchema.parse(await response.json());
  if (made.source !== 'global_daily') throw new Error('Expected a Global Daily session.');
  return made;
}

const sessionCount = async (): Promise<number> =>
  (await db.pool.query<{ n: number }>('SELECT count(*)::int AS n FROM sessions')).rows[0]?.n ?? 0;

let tokens: Record<string, string>;

beforeAll(async () => {
  send = api();
  await db.staffPool.query(`INSERT INTO staff (handle, role) VALUES ($1, 'reviewer')`, [reviewer]);
  bank = await loadContentFolder(fileURLToPath(new URL('../../../content', import.meta.url)));
  await importBankWith();
  for (const id of questions)
    await publishQuestion(staffDeps(), { id, version: 1, reviewer, today });
  tokens = {};
  await approveVersion(staffDeps(), 'daily', { id: CORRECTED, version: 1, reviewer, today });
  for (const date of [TODAY, TOMORROW, PAST_WINDOW, BEFORE_WINDOW])
    tokens[date] = await publish(date);
});

describe('BE-05 done-when: get-or-create returns one session (roadmap §7)', () => {
  it('DLY-07: 50 parallel creates for one player and date return one session', async () => {
    const bearer = await player();
    const before = await sessionCount();

    const answers = await inParallel(50, () => session(bearer, TODAY));

    expect(new Set(answers.map((answer) => answer.id)).size).toBe(1);
    expect(await sessionCount()).toBe(before + 1);
  });

  it('50 parallel creates through two instances on two pools return one session', async () => {
    const bearer = await player();
    const both = [send, api(db.createPool())];
    const before = await sessionCount();

    const answers = await inParallel(50, (i) => session(bearer, TODAY, both[i % 2]));

    expect(new Set(answers.map((answer) => answer.id)).size).toBe(1);
    expect(await sessionCount()).toBe(before + 1);
  });

  it('a create that loses the race waits for the winner to commit, then answers with its session', async () => {
    const bearer = await player();
    const me = (await (await send('GET', '/me', undefined, bearer)).json()) as { playerId: string };
    const winner = new Client({ connectionString: db.appUrl });
    await winner.connect();
    try {
      await winner.query('BEGIN');
      const inserted = await winner.query<{ id: string }>(
        `INSERT INTO sessions (player_id, source, mode, local_date, content_version, expires_at)
           VALUES ($1, 'global_daily', 'standard', $2, 'the-winners-token', now()) RETURNING id`,
        [me.playerId, TODAY],
      );
      const losing = session(bearer, TODAY);
      let waiting = 0;
      for (let tries = 0; tries < 250 && waiting === 0; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        const { rows } = await winner.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'
              AND query ILIKE 'insert into "sessions"%'`,
        );
        waiting = rows[0]?.n ?? 0;
      }
      expect(waiting).toBe(1);
      await winner.query('COMMIT');

      expect(await losing).toMatchObject({
        id: inserted.rows[0]?.id,
        contentVersion: 'the-winners-token',
      });
    } finally {
      await winner.end();
    }
  });
});

describe('POST /sessions for a Global Daily (ADR 0119)', () => {
  it('DLY-07, OFF-01: tomorrow is accepted, and a second call returns the same session', async () => {
    const bearer = await player();

    const first = await session(bearer, TOMORROW);
    const second = await session(bearer, TOMORROW);

    expect(first).toMatchObject({
      source: 'global_daily',
      mode: 'standard',
      status: 'open',
      date: TOMORROW,
      contentVersion: tokens[TOMORROW],
      // ADR 0024 S9: the instant the date has ended everywhere.
      expiresAt: '2026-12-11T12:00:00.000Z',
      serverTime: new Date(AT).toISOString(),
      result: null,
    });
    expect(second).toEqual(first);
  });

  it('answers daily_not_available outside the window, daily or no daily, and for a date with none', async () => {
    const bearer = await player();
    for (const date of [PAST_WINDOW, BEFORE_WINDOW, NO_DAILY, YEAR_50]) {
      const response = await create(bearer, date);
      expect(response.status).toBe(404);
      expect((await problemIn(response)).code).toBe('daily_not_available');
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
  });

  it('gives each player their own session of a date, and nobody a session without signing in', async () => {
    const [one, other] = [
      await session(await player(), TODAY),
      await session(await player(), TODAY),
    ];
    expect(other.id).not.toBe(one.id);
    expect(other.contentVersion).toBe(one.contentVersion);

    expect((await create({}, TODAY)).status).toBe(401);
  });

  it('answers daily_not_available for a Daily 5 and not_found for a quiz, until BE-18 and BE-13b', async () => {
    const bearer = await player();
    const daily5 = await send('POST', '/sessions', { source: 'daily_5', date: TODAY }, bearer);
    const quiz = await send(
      'POST',
      '/sessions',
      { source: 'quiz', quizId: 'example-science-warm-up', mode: 'standard' },
      bearer,
    );
    expect((await problemIn(daily5)).code).toBe('daily_not_available');
    expect((await problemIn(quiz)).code).toBe('not_found');
  });
});

describe("the owner's ruling on correcting and retiring a published daily (ADR 0119)", () => {
  it('a corrected question reaches a published daily when its revision is raised, for new sessions only', async () => {
    const early = await player();
    const held = await session(early, CORRECTED);

    expect(await importBankWith({ batsKey: true })).toEqual([
      { kind: 'question', id: bats, version: 2 },
    ]);
    await approveVersion(staffDeps(), 'question', { id: bats, version: 2, reviewer, today });
    // The daily's file hasn't changed, so new sessions still get the old key.
    expect((await session(await player(), CORRECTED)).contentVersion).toBe(held.contentVersion);
    expect(await batsKeyIn(held.contentVersion)).toEqual({ value: false });

    expect(await importBankWith({ batsKey: true, revision: 'revision: 1\n' })).toEqual([
      { kind: 'daily', id: CORRECTED, version: 2 },
    ]);
    await approveVersion(staffDeps(), 'daily', { id: CORRECTED, version: 2, reviewer, today });
    const late = await session(await player(), CORRECTED);

    expect(late.contentVersion).not.toBe(held.contentVersion);
    expect(await batsKeyIn(late.contentVersion)).toEqual({ value: true });
    expect((await session(early, CORRECTED)).contentVersion).toBe(held.contentVersion);
    expect(await batsKeyIn(held.contentVersion)).toEqual({ value: false });
  });

  it('a retired question ends no daily; retiring the daily ends new sessions and keeps the old playable', async () => {
    const early = await player();
    await retireItem(staffDeps().db, 'question', bats, reviewer);
    const held = await session(early, CORRECTED);

    await retireItem(staffDeps().db, 'daily', CORRECTED, reviewer);

    expect((await problemIn(await create(await player(), CORRECTED))).code).toBe(
      'daily_not_available',
    );
    expect((await session(early, CORRECTED)).id).toBe(held.id);
    expect((await send('GET', `/daily/global/${CORRECTED}/${held.contentVersion}`)).status).toBe(
      200,
    );
  });
});

describe('GET /daily/global/:date/:contentVersion (DLY-01, DLY-02)', () => {
  const path = () => `/daily/global/${TODAY}/${tokens[TODAY] ?? ''}`;

  it('serves one body to every caller, signed in or not, immutable under its token', async () => {
    const anonymous = await send('GET', path());
    const signedIn = await send('GET', path(), undefined, await player());

    expect(anonymous.status).toBe(200);
    expect(anonymous.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(anonymous.headers.get('etag')).toBe(`"${tokens[TODAY] ?? ''}"`);
    const body = dailySetSchema.parse(await anonymous.json());
    expect(body).toMatchObject({ date: TODAY, contentVersion: tokens[TODAY] });
    expect(body.questions.map((question) => question.id)).toEqual(questions);
    expect(await signedIn.json()).toEqual(body);
  });

  it('answers 304 to If-None-Match with its tag', async () => {
    const response = await send('GET', path(), undefined, {
      'If-None-Match': `"${tokens[TODAY] ?? ''}"`,
    });
    expect(response.status).toBe(304);
  });

  it("answers daily_not_available for a token that isn't the date's", async () => {
    for (const wrong of [
      `/daily/global/${TODAY}/${tokens[TOMORROW] ?? ''}`,
      `/daily/global/${TODAY}/AAAAAAAAAAAAAAAAAAAAAA`,
      `/daily/global/${NO_DAILY}/${tokens[TODAY] ?? ''}`,
    ]) {
      const response = await send('GET', wrong);
      expect(response.status).toBe(404);
      expect((await problemIn(response)).code).toBe('daily_not_available');
    }
  });
});

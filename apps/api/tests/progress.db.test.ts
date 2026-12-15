import { randomBytes, randomUUID } from 'node:crypto';
import { progressSchema } from '@repo/contracts';
import type { GuestResponse, Progress } from '@repo/contracts';
import { newPlayerProgressFixture, progressQueryFixture } from '@repo/contracts/fixtures';
import { addDays, parseLocalDate } from '@repo/game-rules';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createDb } from '../src/db/client.ts';
import { createAuth } from '../src/identity/index.ts';
import { silentLogger } from '../src/observability/log.ts';
import { useTestDatabase } from './db/harness.ts';
import { problemIn } from './support.ts';

// ADR 0121: progress is worked out on each read from the two ledgers, on the player's own today.
const db = useTestDatabase();

/** The newPlayerProgress fixture's moment: the evening of the 21st in Kathmandu. */
const AT = Date.parse(newPlayerProgressFixture.serverTime);
const TODAY = parseLocalDate(newPlayerProgressFixture.asOfDate);

let app: ReturnType<typeof createApp>;

beforeAll(() => {
  const drizzle = createDb(db.pool);
  const auth = createAuth({ db: drizzle, secret: 'a'.repeat(43), logger: silentLogger });
  app = createApp({
    commit: 'abc1234',
    now: () => AT,
    identity: { db: drizzle, auth, ready: () => true },
  });
});

async function guest() {
  const response = await app.request('/auth/guest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceId: randomUUID(),
      deviceSecret: randomBytes(32).toString('base64url'),
    }),
  });
  const { playerId, session } = (await response.json()) as GuestResponse;
  return { playerId, headers: { Authorization: `Bearer ${session.token}` } };
}
type Guest = Awaited<ReturnType<typeof guest>>;

const query = (timeZone: string, utcOffsetMinutes: number) =>
  `/me/progress?timeZone=${encodeURIComponent(timeZone)}&utcOffsetMinutes=${String(utcOffsetMinutes)}`;
const KATHMANDU = query(progressQueryFixture.timeZone, progressQueryFixture.utcOffsetMinutes);

async function progress({ headers }: Guest, path = KATHMANDU): Promise<Progress> {
  const response = await app.request(path, { headers });
  expect(response.status).toBe(200);
  return progressSchema.parse(await response.json());
}

/** Ledger rows as completions leave them: one session, XP event and streak day for each date. */
async function credit({ playerId }: Guest, daysAgo: readonly number[], amount = 20): Promise<void> {
  await db.pool.query(
    `WITH made AS (
       INSERT INTO sessions (player_id, source, mode, local_date, content_version, expires_at)
         SELECT $1, 'global_daily', 'standard', day, 'token', now() FROM unnest($2::date[]) day
         RETURNING id, local_date),
     xp AS (INSERT INTO xp_events (player_id, session_id, local_date, amount)
       SELECT $1, id, local_date, $3 FROM made)
     INSERT INTO streak_days (player_id, session_id, local_date) SELECT $1, id, local_date FROM made`,
    [playerId, daysAgo.map((days) => addDays(TODAY, -days)), amount],
  );
}

describe('GET /me/progress (STK-02)', () => {
  it("a new player's progress is the newPlayerProgress fixture", async () => {
    expect(await progress(await guest())).toEqual(newPlayerProgressFixture);
  });

  it('the status is at_risk the day after a credited day, and frozen once a freeze has covered one', async () => {
    const player = await guest();
    await credit(player, [4, 3, 2]);
    // The third day in a row earned a freeze, and yesterday spent it.
    expect((await progress(player)).streak).toEqual({
      current: 3,
      best: 3,
      freezesHeld: 0,
      status: 'frozen',
      lastCreditedDate: '2026-11-19',
    });
    await credit(player, [1]);
    expect((await progress(player)).streak).toMatchObject({
      current: 4,
      freezesHeld: 1,
      status: 'at_risk',
    });
  });

  it("XP-04: xp.today is the ledger's sum for asOfDate, with no cap", async () => {
    const player = await guest();
    await credit(player, [1], 30);
    await credit(player, [0], 250);
    expect((await progress(player)).xp.today).toBe(250);
  });

  it('an unknown zone is answered by its offset', async () => {
    const player = await guest();
    // 12:09Z: fourteen hours east it is already the 22nd.
    expect((await progress(player, query('Mars/Olympus', 840))).asOfDate).toBe('2026-11-22');
    expect((await progress(player, query('Mars/Olympus', 0))).asOfDate).toBe('2026-11-21');
  });

  it('the goal is the tier the player set', async () => {
    const player = await guest();
    await app.request('/me', {
      method: 'PATCH',
      headers: { ...player.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dailyGoal: 'serious' }),
    });
    expect((await progress(player)).dailyGoal).toEqual({ tier: 'serious', target: 100 });
  });

  it("another player's ledger is never read", async () => {
    await credit(await guest(), [2, 1, 0]);
    expect(await progress(await guest())).toEqual(newPlayerProgressFixture);
    expect((await problemIn(await app.request(KATHMANDU))).code).toBe('unauthenticated');
  });
});

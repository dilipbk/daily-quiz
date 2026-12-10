import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createDb, inTransaction } from '../src/db/client.ts';
import { insertPlayer, lockPlayer } from '../src/players/index.ts';
import { useTestDatabase } from './db/harness.ts';

// A player is the row every game table hangs from, and its lock is what makes two commands on
// one player run one after the other (D1, ADR 0092, BE-02).
const db = useTestDatabase();

/** Postgres's SQLSTATE for "permission denied". */
const INSUFFICIENT_PRIVILEGE = '42501';

/** Postgres's SQLSTATE for text that is not a valid value of the type, here a uuid. */
const INVALID_TEXT_REPRESENTATION = '22P02';

/** The SQLSTATE of a failed statement, whether pg's error or Drizzle's wrapper around it. */
function sqlstateOf(error: unknown): unknown {
  const { code, cause } = error as { code?: unknown; cause?: { code?: unknown } };
  return code ?? cause?.code;
}

/** RFC 9562's version 7, in the lowercase text Postgres prints. */
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function refusalCode(sql: string): Promise<unknown> {
  try {
    await db.pool.query(sql);
  } catch (error) {
    return (error as { code?: unknown }).code;
  }
  throw new Error('expected the statement to be refused');
}

/**
 * Resolves once `count` of this database's sessions are waiting on a lock. It polls the server's
 * own view, so a test waits for the state it needs rather than for a guessed delay.
 */
async function sessionsWaitingOnALock(count: number): Promise<void> {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const result = await db.pool.query<{ waiting: number }>(
      `SELECT count(*)::int AS waiting FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`,
    );
    if (result.rows[0]?.waiting === count) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`no ${String(count)} sessions waited on a lock`);
}

/** The advisory locks granted in this database right now. */
async function advisoryLocksHeld(): Promise<number> {
  const result = await db.pool.query<{ held: number }>(
    `SELECT count(*)::int AS held FROM pg_locks l
       JOIN pg_database d ON d.oid = l.database
      WHERE d.datname = current_database() AND l.locktype = 'advisory' AND l.granted`,
  );
  return result.rows[0]?.held ?? 0;
}

/** A promise and the function that settles it, for holding a transaction open. */
function gate(): { opened: Promise<void>; open: () => void } {
  let open = (): void => undefined;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open };
}

describe('players', () => {
  it('a player gets a version 7 uuid and a creation time', async () => {
    const before = Date.now();
    const player = await insertPlayer(createDb(db.pool));
    const after = Date.now();

    expect(player.id).toMatch(UUID_V7);
    expect(player.createdAt).toBeInstanceOf(Date);
    // The server's clock and the test's are the same machine's; a second either side is slack.
    expect(player.createdAt.getTime()).toBeGreaterThanOrEqual(before - 1_000);
    expect(player.createdAt.getTime()).toBeLessThanOrEqual(after + 1_000);
  });

  it('lockPlayer makes two commands on one player run one after the other', async () => {
    const first = createDb(db.pool);
    const second = createDb(db.createPool());
    const { id } = await insertPlayer(first);
    const events: string[] = [];
    const firstMayCommit = gate();
    const firstLocked = gate();

    const firstCommand = inTransaction(first, async (tx) => {
      expect(await lockPlayer(tx, id)).toBe(true);
      events.push('first locked');
      firstLocked.open();
      await firstMayCommit.opened;
      events.push('first commits');
    });
    await firstLocked.opened;
    const secondCommand = inTransaction(second, async (tx) => {
      expect(await lockPlayer(tx, id)).toBe(true);
      events.push('second locked');
    });

    await sessionsWaitingOnALock(1);
    events.push('second waits');
    firstMayCommit.open();
    await Promise.all([firstCommand, secondCommand]);

    expect(events).toEqual(['first locked', 'second waits', 'first commits', 'second locked']);
  });

  it('lockPlayer answers false for a player that does not exist', async () => {
    const found = await inTransaction(createDb(db.pool), (tx) => lockPlayer(tx, randomUUID()));
    expect(found).toBe(false);
  });

  it('two commands on different players do not wait for each other', async () => {
    const first = createDb(db.pool);
    const second = createDb(db.createPool());
    const [one, other] = [await insertPlayer(first), await insertPlayer(first)];
    const bothLocked = gate();
    const release = gate();
    let locked = 0;
    const hold = (on: typeof first, id: string) =>
      inTransaction(on, async (tx) => {
        expect(await lockPlayer(tx, id)).toBe(true);
        locked += 1;
        if (locked === 2) bothLocked.open();
        await release.opened;
      });

    const commands = Promise.all([hold(first, one.id), hold(second, other.id)]);
    // Had the second waited for the first, neither would get here: the first holds until release.
    await bothLocked.opened;
    expect(await advisoryLocksHeld()).toBe(2);
    release.open();
    await commands;
    expect(await advisoryLocksHeld()).toBe(0);
  });

  it('the lock is released when its transaction rolls back', async () => {
    const executor = createDb(db.pool);
    const { id } = await insertPlayer(executor);
    const failure = new Error('the command failed');

    const outcome = await inTransaction(executor, async (tx) => {
      await lockPlayer(tx, id);
      expect(await advisoryLocksHeld()).toBe(1);
      throw failure;
    }).catch((error: unknown) => error);

    expect(outcome).toBe(failure);
    expect(await advisoryLocksHeld()).toBe(0);
    expect(await inTransaction(executor, (tx) => lockPlayer(tx, id))).toBe(true);
  });

  it("lockPlayer sees a player's state as it is after the lock is granted", async () => {
    // The first command creates the player and holds its lock; the second asks for the same
    // player while it does not yet exist for anyone else. Answering from a snapshot taken before
    // the wait would say "no such player".
    const first = createDb(db.pool);
    const second = createDb(db.createPool());
    const mayCommit = gate();
    const created = gate();
    let id = '';

    const creating = inTransaction(first, async (tx) => {
      id = (await insertPlayer(tx)).id;
      await lockPlayer(tx, id);
      created.open();
      await mayCommit.opened;
    });
    await created.opened;
    const asking = inTransaction(second, (tx) => lockPlayer(tx, id));

    await sessionsWaitingOnALock(1);
    mayCommit.open();
    await creating;
    expect(await asking).toBe(true);
  });

  it('lockPlayer takes one lock for a player however its id is written', async () => {
    // Postgres reads an uppercase uuid as the same row, so it must be the same lock too.
    const first = createDb(db.pool);
    const second = createDb(db.createPool());
    const { id } = await insertPlayer(first);
    const locked = gate();
    const release = gate();

    const firstCommand = inTransaction(first, async (tx) => {
      expect(await lockPlayer(tx, id)).toBe(true);
      locked.open();
      await release.opened;
    });
    await locked.opened;
    const secondCommand = inTransaction(second, (tx) => lockPlayer(tx, id.toUpperCase()));
    try {
      await sessionsWaitingOnALock(1);
    } finally {
      release.open();
    }
    await firstCommand;
    expect(await secondCommand).toBe(true);
  });

  it('lockPlayer refuses an id that is not a uuid before it takes any lock', async () => {
    // A failed statement aborts the transaction and releases its locks at once, so what it held
    // cannot be read afterwards. Instead another session holds the lock the raw text would hash
    // to: a check made after locking would wait on it, and fail on lock_timeout, not on the id.
    const malformed = 'not-a-player-id';
    const holder = await db.pool.connect();
    try {
      await holder.query('BEGIN');
      await holder.query(`SELECT pg_advisory_xact_lock(hashtextextended('player:' || $1, 0))`, [
        malformed,
      ]);
      const failure = await inTransaction(createDb(db.createPool()), async (tx) => {
        await tx.execute(sql`SET LOCAL lock_timeout = '1s'`);
        return lockPlayer(tx, malformed);
      }).catch((error: unknown) => error);

      expect(sqlstateOf(failure)).toBe(INVALID_TEXT_REPRESENTATION);
    } finally {
      await holder.query('ROLLBACK');
      holder.release();
    }
  });

  it("the application's role cannot update or delete a player", async () => {
    await insertPlayer(createDb(db.pool));
    expect(await refusalCode('UPDATE players SET created_at = now()')).toBe(INSUFFICIENT_PRIVILEGE);
    expect(await refusalCode('DELETE FROM players')).toBe(INSUFFICIENT_PRIVILEGE);
  });
});

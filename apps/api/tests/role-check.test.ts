import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { ConfigError } from '../src/env.ts';
import { ROLE_RECHECK_MS, checkApplicationRole, checkRoleAtStart } from '../src/db/role-check.ts';
import { recordingLogger } from './support.ts';

// Which connection failures mean "the database is unreachable" and which must stop the API
// (D2, ADR 0079, BE-02). Only an outage is answered; a misconfiguration is thrown as it is.

/** A pool whose every connection attempt fails with `error`. */
function failingPool(error: Error): Pool {
  return { connect: () => Promise.reject(error) } as unknown as Pool;
}

/** A Node socket error, as `net` and `dns` raise them: a code, no `severity`. */
function nodeError(code: string): Error {
  return Object.assign(new Error(`${code} 10.0.0.1:5432`), { code });
}

/** An error the server sent: pg sets `severity` and the SQLSTATE as `code`. */
function serverError(code: string): Error {
  return Object.assign(new Error('from the server'), { code, severity: 'FATAL' });
}

async function outcome(error: Error): Promise<unknown> {
  return checkApplicationRole(failingPool(error), 1_000).catch((thrown: unknown) => thrown);
}

describe('checkApplicationRole on a failed connection', () => {
  it.each([
    'ECONNREFUSED',
    'ETIMEDOUT',
    'EHOSTUNREACH',
    'ENETUNREACH',
    'ECONNRESET',
    'ENOTFOUND',
    'EAI_AGAIN',
  ])('answers unreachable for the network error %s', async (code) => {
    expect(await outcome(nodeError(code))).toBe('unreachable');
  });

  // pg-pool 3.14's two timeouts, by their exact text: neither error carries a code.
  it("answers unreachable when a new connection hits the pool's connectionTimeoutMillis", async () => {
    const timedOut = new Error('Connection terminated due to connection timeout', {
      cause: new Error('Connection terminated unexpectedly'),
    });
    expect(await outcome(timedOut)).toBe('unreachable');
  });

  it("answers unreachable when a wait in a full pool's queue times out", async () => {
    expect(await outcome(new Error('timeout exceeded when trying to connect'))).toBe('unreachable');
  });

  it.each([
    ['a TLS certificate failure', nodeError('CERT_HAS_EXPIRED')],
    ['a self-signed certificate', nodeError('DEPTH_ZERO_SELF_SIGNED_CERT')],
    ['a server without TLS', new Error('The server does not support SSL connections')],
    ['a connection closed during start-up', new Error('Connection terminated unexpectedly')],
    ['a broken pipe', nodeError('EPIPE')],
    ['a failed password', serverError('28P01')],
    ['a missing database', serverError('3D000')],
    ['a server error shaped like a network code', serverError('ECONN')],
  ])('throws %s as it is', async (_, error) => {
    expect(await outcome(error)).toBe(error);
  });
});

/** A check that gives `answers` in turn, and a timer that runs only when the test says. */
function schedule(answers: readonly ('ok' | 'unreachable' | Error)[]) {
  const logger = recordingLogger();
  const timers: { ms: number; run: () => void }[] = [];
  const failures: unknown[] = [];
  let calls = 0;
  const check = (): Promise<'ok' | 'unreachable'> => {
    const answer = answers[calls];
    calls += 1;
    if (answer === undefined) throw new Error('the check ran more often than the test expected');
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  };
  const deps = {
    check,
    logger,
    after: (ms: number, run: () => void) => {
      timers.push({ ms, run });
    },
    fail: (error: unknown) => {
      failures.push(error);
    },
  };
  /** Runs the one timer that is due, and lets its check settle. */
  const fire = async (): Promise<void> => {
    const timer = timers.shift();
    if (timer === undefined) throw new Error('no timer is set');
    timer.run();
    await new Promise((resolve) => setImmediate(resolve));
  };
  const messages = () => logger.logged.map(({ msg }) => msg);
  return { deps, timers, failures, fire, messages, calls: () => calls };
}

const refused = new ConfigError('DATABASE_URL connects as a role that can change the schema.');

describe('checkRoleAtStart: the role check at start and after an outage', () => {
  it('the check is retried every 30 seconds', () => {
    expect(ROLE_RECHECK_MS).toBe(30_000);
  });

  it('a role checked at start logs it and sets no timer', async () => {
    const run = schedule(['ok']);

    await checkRoleAtStart(run.deps);

    expect(run.messages()).toEqual(['database role: checked']);
    expect(run.timers).toEqual([]);
  });

  it('an unreachable database at start is logged, then checked every 30 s until it answers', async () => {
    const run = schedule(['unreachable', 'unreachable', 'ok']);

    await checkRoleAtStart(run.deps);
    expect(run.messages()).toEqual(['database role: not checked, database unreachable']);
    expect(run.timers.map(({ ms }) => ms)).toEqual([ROLE_RECHECK_MS]);

    await run.fire();
    expect(run.timers.map(({ ms }) => ms)).toEqual([ROLE_RECHECK_MS]);
    await run.fire();

    expect(run.calls()).toBe(3);
    expect(run.timers).toEqual([]);
    expect(run.messages()).toEqual([
      'database role: not checked, database unreachable',
      'database role: checked',
    ]);
    expect(run.failures).toEqual([]);
  });

  it('a refused role at start is thrown before anything is scheduled', async () => {
    const run = schedule([refused]);

    await expect(checkRoleAtStart(run.deps)).rejects.toBe(refused);
    expect(run.timers).toEqual([]);
    expect(run.messages()).toEqual([]);
  });

  it('a refused role found on a later check is handed to fail, and checking stops', async () => {
    const run = schedule(['unreachable', refused]);

    await checkRoleAtStart(run.deps);
    await run.fire();

    expect(run.failures).toEqual([refused]);
    expect(run.timers).toEqual([]);
    expect(run.messages()).not.toContain('database role: checked');
  });
});

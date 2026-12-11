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
  const stops: number[] = [];
  const state = { stopping: false };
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
    stop: (code: number) => {
      stops.push(code);
      state.stopping = true;
    },
    stopping: () => state.stopping,
  };
  /** Runs the one timer that is due, and lets its check settle. */
  const fire = async (): Promise<void> => {
    const timer = timers.shift();
    if (timer === undefined) throw new Error('no timer is set');
    timer.run();
    await new Promise((resolve) => setImmediate(resolve));
  };
  const messages = () => logger.logged.map(({ msg }) => msg);
  return { deps, timers, stops, state, fire, messages, logger, calls: () => calls };
}

const refused = new ConfigError('DATABASE_URL connects as a role that can change the schema.');

/** A server that is up but not accepting connections yet, as pg raises it. */
const notReady = Object.assign(new Error('the database system is starting up do-not-log'), {
  code: '57P03',
  severity: 'FATAL',
});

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
    expect(run.stops).toEqual([]);
  });

  it('a refused role at start is thrown before anything is scheduled', async () => {
    const run = schedule([refused]);

    await expect(checkRoleAtStart(run.deps)).rejects.toBe(refused);
    expect(run.timers).toEqual([]);
    expect(run.messages()).toEqual([]);
  });

  // A server that answers "not ready" at start is ridden out like one that does not answer (nit 9).
  it.each(['57P01', '57P02', '57P03', '53300', '53200'])(
    'a server that answers %s at start: the API starts, says so and checks again in 30 s',
    async (code) => {
      const run = schedule([serverError(code), 'ok']);

      await checkRoleAtStart(run.deps);

      expect(run.logger.logged).toEqual([
        {
          level: 'info',
          msg: 'database role: not checked, database not ready',
          fields: { sqlstate: code },
        },
      ]);
      expect(run.timers.map(({ ms }) => ms)).toEqual([ROLE_RECHECK_MS]);
      await run.fire();
      expect(run.messages().at(-1)).toBe('database role: checked');
      expect(JSON.stringify(run.logger.logged)).not.toContain('from the server');
    },
  );

  it.each(['28P01', '28000', '3D000', '42501'])(
    'a server that answers %s at start stops the API: a misconfiguration',
    async (code) => {
      const error = serverError(code);
      const run = schedule([error]);

      await expect(checkRoleAtStart(run.deps)).rejects.toBe(error);
      expect(run.timers).toEqual([]);
    },
  );

  it('a refused role found on a later check stops the API with code 1, and checking stops', async () => {
    const run = schedule(['unreachable', refused]);

    await checkRoleAtStart(run.deps);
    await run.fire();

    expect(run.stops).toEqual([1]);
    expect(run.timers).toEqual([]);
    expect(run.logger.logged.at(-1)).toEqual({
      level: 'error',
      msg: refused.message,
      fields: undefined,
    });
  });

  it('a refused role found later stops the API even when the error log throws', async () => {
    const run = schedule(['unreachable', refused]);
    await checkRoleAtStart(run.deps);
    run.deps.logger.error = () => {
      throw new Error('the log sink failed');
    };

    await run.fire();

    expect(run.stops).toEqual([1]);
  });

  it('a server that is not ready on a later try is logged by its SQLSTATE and tried again', async () => {
    const run = schedule(['unreachable', notReady, 'ok']);

    await checkRoleAtStart(run.deps);
    await run.fire();

    expect(run.stops).toEqual([]);
    expect(run.timers.map(({ ms }) => ms)).toEqual([ROLE_RECHECK_MS]);
    expect(run.logger.logged.at(-1)).toEqual({
      level: 'warn',
      msg: 'database role: check failed, will try again',
      fields: { sqlstate: '57P03' },
    });
    await run.fire();
    expect(run.messages().at(-1)).toBe('database role: checked');
    expect(JSON.stringify(run.logger.logged)).not.toContain('do-not-log');
  });

  it('any other failure on a later try, such as a pool already ended, is tried again', async () => {
    const run = schedule(['unreachable', new Error('Cannot use a pool after calling end')]);

    await checkRoleAtStart(run.deps);
    await run.fire();

    expect(run.stops).toEqual([]);
    expect(run.timers).toHaveLength(1);
  });

  it('no try is made or scheduled once the stop has begun', async () => {
    const run = schedule(['unreachable', 'unreachable']);
    await checkRoleAtStart(run.deps);

    // A try already due when the stop begins does not run.
    run.state.stopping = true;
    await run.fire();
    expect(run.calls()).toBe(1);
    expect(run.timers).toEqual([]);
  });

  it('a try in flight when the stop begins schedules no other', async () => {
    const run = schedule(['unreachable', 'unreachable']);
    await checkRoleAtStart(run.deps);

    const timer = run.timers.shift();
    timer?.run();
    run.state.stopping = true;
    await new Promise((resolve) => setImmediate(resolve));

    expect(run.calls()).toBe(2);
    expect(run.timers).toEqual([]);
  });

  it('a logger that throws on a later try leaves no unhandled rejection', async () => {
    const run = schedule(['unreachable', 'ok']);
    await checkRoleAtStart(run.deps);
    const unhandled: unknown[] = [];
    const listener = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', listener);
    try {
      run.deps.logger.info = () => {
        throw new Error('the log sink failed');
      };
      await run.fire();
      await new Promise((resolve) => setTimeout(resolve, 10));
    } finally {
      process.off('unhandledRejection', listener);
    }

    expect(unhandled).toEqual([]);
  });
});

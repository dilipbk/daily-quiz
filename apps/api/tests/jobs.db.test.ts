import { Client } from 'pg';
import { afterEach, describe, expect, it } from 'vitest';
import { startJobs } from '../src/jobs/run.ts';
import type { Jobs } from '../src/jobs/run.ts';
import { RATE_LIMIT_SWEEP_QUEUE } from '../src/jobs/rate-limit-sweep.ts';
import type { Pool } from '../src/db/pool.ts';
import { useTestDatabase } from './db/harness.ts';
import { recordingLogger } from './support.ts';

// How the API starts its jobs (BE-23): without ever stopping a start for a database that is not
// there yet, and with the sweep scheduled as soon as the database answers.
const db = useTestDatabase();
const running: Jobs[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((jobs) => jobs.stop()));
  // The application's role cannot unschedule; the owner clears the table between tests.
  const owner = new Client({ connectionString: db.ownerUrl });
  await owner.connect();
  try {
    await owner.query('DELETE FROM pgboss.schedule');
  } finally {
    await owner.end();
  }
});

async function schedules(): Promise<{ name: string; cron: string }[]> {
  const result = await db.pool.query<{ name: string; cron: string }>(
    'SELECT name, cron FROM pgboss.schedule',
  );
  return result.rows;
}

describe('starting the jobs', () => {
  it('stores the sweep schedule and logs that it did', async () => {
    const logger = recordingLogger();
    const jobs = startJobs({ pool: db.pool, sweep: () => Promise.resolve(0), logger });
    running.push(jobs);

    await jobs.started();

    expect(await schedules()).toEqual([{ name: RATE_LIMIT_SWEEP_QUEUE, cron: '* * * * *' }]);
    expect(logger.logged).toEqual([
      { level: 'info', msg: 'jobs: rate limit sweep scheduled', fields: undefined },
    ]);
  });

  it('a database that does not answer does not stop the start: it logs without a message and tries again', async () => {
    let up = false;
    const flaky = {
      query: (...args: unknown[]) =>
        up
          ? (db.pool.query as (...a: unknown[]) => Promise<unknown>)(...args)
          : Promise.reject(
              Object.assign(new Error('connect to 10.9.8.7 refused'), { code: 'ECONNREFUSED' }),
            ),
    } as unknown as Pool;
    const logger = recordingLogger();
    const retries: (() => void)[] = [];
    const jobs = startJobs({
      pool: flaky,
      sweep: () => Promise.resolve(0),
      logger,
      retryMs: 30_000,
      after: (ms, run) => {
        expect(ms).toBe(30_000);
        retries.push(run);
      },
    });
    running.push(jobs);

    await jobs.started();
    expect(await schedules()).toEqual([]);
    expect(logger.logged.map(({ level, msg }) => `${level}: ${msg}`)).toEqual([
      'warn: jobs failed to start, trying again',
    ]);
    expect(JSON.stringify(logger.logged)).not.toContain('10.9.8.7');
    expect(retries).toHaveLength(1);

    up = true;
    retries[0]?.();
    await jobs.started();

    expect(await schedules()).toHaveLength(1);
    expect(retries).toHaveLength(1);
  });

  it('stop after a failed start cancels the retry', async () => {
    const broken = { query: () => Promise.reject(new Error('down')) } as unknown as Pool;
    const retries: (() => void)[] = [];
    const jobs = startJobs({
      pool: broken,
      sweep: () => Promise.resolve(0),
      logger: recordingLogger(),
      after: (_ms, run) => retries.push(run),
    });
    await jobs.started();

    await jobs.stop();
    retries[0]?.();
    await jobs.started();

    expect(retries).toHaveLength(1);
  });
});

// `pnpm --filter @repo/api review-timing <handle>`: the mean time between a reviewer's approvals
// and rejections since they last signed in, read from the audit log. 21 decisions time 20 reviews.
import { pathToFileURL } from 'node:url';
import { staffHandleSchema } from '@repo/contracts/admin';
import { createDb } from '../src/db/client.ts';
import { createAdminPool } from '../src/db/pool.ts';
import { ConfigError, readAdminDatabaseUrl } from '../src/env.ts';
import { createLogger } from '../src/observability/log.ts';
import { decisionTimes } from '../src/staff/index.ts';

/** The mean gap between instants, in seconds; `undefined` for fewer than two. */
export function meanGapSeconds(instants: readonly Date[]): number | undefined {
  if (instants.length < 2) return undefined;
  const times = instants.map((instant) => instant.getTime());
  return (Math.max(...times) - Math.min(...times)) / (times.length - 1) / 1000;
}

/** Runs the command and returns the exit code. */
export async function runReviewTiming(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
  print: (line: string) => void,
): Promise<number> {
  const handle = staffHandleSchema.safeParse(argv.find((arg) => arg !== '--'));
  if (!handle.success) {
    print('usage: review-timing <handle>');
    return 1;
  }
  let databaseUrl: string;
  try {
    databaseUrl = readAdminDatabaseUrl(env);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    print(error.message);
    return 1;
  }
  const pool = createAdminPool(databaseUrl, createLogger(print, Date.now));
  try {
    const decisions = await decisionTimes(createDb(pool), handle.data);
    const mean = meanGapSeconds(decisions);
    if (mean === undefined) {
      print(`${handle.data} has fewer than two decisions since the last sign-in.`);
      return 1;
    }
    print(
      `${handle.data}: ${String(decisions.length)} decisions since the last sign-in, ${mean.toFixed(1)} s apart on average`,
    );
    return 0;
  } finally {
    await pool.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await runReviewTiming(process.argv.slice(2), process.env, console.log);
}

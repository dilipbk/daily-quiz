// The image's entry point: `node apps/api/src/main.ts <command>` (ADR 0079). Node is started
// directly, so it is PID 1 and receives the platform's stop signal itself.
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { memoryMediaStore, r2MediaStore } from './content/index.ts';
import { createAuth } from './identity/index.ts';
import { createDb } from './db/client.ts';
import { createAdminPool, createPools } from './db/pool.ts';
import { checkApplicationRole, checkRoleAtStart } from './db/role-check.ts';
import {
  ConfigError,
  readClientIpHeader,
  readCommit,
  readAdmin,
  readDatabaseUrl,
  readMediaBaseUrl,
  readPort,
  readR2,
  readAuthSecret,
  readRateLimitHashKey,
  readSentry,
} from './env.ts';
import { POOLS_END_MS, closeBeforeExit } from './exit.ts';
import { announceClientAddress } from './http/client-address.ts';
import { runMigrate } from './migrate.ts';
import { describeCrash, handleProcessCrashes, unsafeNodeFlag } from './observability/crash.ts';
import { createLogger } from './observability/log.ts';
import { loadReporter } from './observability/reporter.ts';
import { createPostgresStore } from './rate-limit/postgres-store.ts';
import { SHUTDOWN_DEADLINE_MS, startServer, stopOnSignals } from './server.ts';
import type { StopControl } from './server.ts';
import { within } from './within.ts';

// Before any command runs: a crash prints its error's name and frames, never its message (BE-08).
const crashes = handleProcessCrashes();

const log = (line: string): void => {
  console.log(line);
};

/** How long the role check at start waits for a connection before calling the database unreachable. */
const ROLE_CHECK_TIMEOUT_MS = 3_000;

/** What a failed start prints: a ConfigError's own text, which names a setting and never its value. */
function startFailure(error: unknown): string {
  return error instanceof ConfigError ? error.message : describeCrash(error, 'start-up failed');
}

async function api(): Promise<void> {
  const port = readPort(process.env);
  const commit = readCommit(process.env);
  const clientIpHeader = readClientIpHeader(process.env);
  const sentry = readSentry(process.env);
  const databaseUrl = readDatabaseUrl(process.env);
  const hashKey = readRateLimitHashKey(process.env);
  const authSecret = readAuthSecret(process.env);
  const adminSettings = readAdmin(process.env);
  // With no bucket set, no question with an image can be published: no original can be fetched.
  const media =
    (process.env.R2_ENDPOINT ?? '') === ''
      ? { media: memoryMediaStore(), mediaBaseUrl: 'https://media.invalid' }
      : { media: r2MediaStore(readR2(process.env)), mediaBaseUrl: readMediaBaseUrl(process.env) };
  // The API logs JSON lines (ADR 0087); the smoke finds the stop's text inside `msg`.
  const logger = createLogger(console.log, Date.now);
  // Without SENTRY_DSN the Sentry SDK is never imported (ADR 0087).
  const reporter = await loadReporter(sentry, commit);
  crashes.reportTo(reporter);
  logger.info(`sentry: ${reporter.enabled ? 'on' : 'off'}`);
  // Streak days are credited by it (ADR 0121).
  logger.info(`time zone data: ${process.versions.tz ?? 'none'}`);
  const mainPools = createPools(databaseUrl, logger);
  // The admin console's pool, as the admin role (ADR 0111). Without it the console is off.
  const adminPool = adminSettings && createAdminPool(adminSettings.databaseUrl, logger);
  const pools = {
    ...mainPools,
    end: async () => {
      await Promise.all([mainPools.end(), adminPool?.end()]);
    },
  };
  // Set once the server listens; the role re-check reads it.
  let control: StopControl | undefined = undefined;
  let server: Awaited<ReturnType<typeof startServer>>;
  // The main pool serves no request until its role is known to be safe (ADR 0092 decision 4).
  let roleChecked = false;
  let adminRoleChecked = false;
  try {
    // A role that can change the schema stops the start; an unreachable database does not, and
    // the check is tried again until it answers (D2, ADR 0079).
    const schedule: Omit<Parameters<typeof checkRoleAtStart>[0], 'check'> = {
      logger,
      after: (ms, run) => {
        setTimeout(run, ms).unref();
      },
      // A refusal found after start ends the process through the same graceful stop a signal
      // uses, with code 1. `control` is never undefined here: a refusal at start is thrown, not
      // passed to `stop`, and the first re-check runs ROLE_RECHECK_MS (30 s) after start, by when
      // the server listens and `control` is set; a start that fails before then exits the
      // process first. The exit is only a fallback that keeps the refusal fatal if that changes.
      stop: (code) => {
        if (control === undefined) process.exit(code);
        else control.stop('a refused database role', code);
      },
      stopping: () => control?.stopping() ?? false,
    };
    await checkRoleAtStart({
      ...schedule,
      check: async () => {
        const answer = await checkApplicationRole(pools.main, ROLE_CHECK_TIMEOUT_MS);
        roleChecked = answer === 'ok';
        return answer;
      },
    });
    // The admin role is held to the same check: it too must not be able to change the schema.
    if (adminPool !== undefined) {
      await checkRoleAtStart({
        ...schedule,
        label: 'admin database role',
        check: async () => {
          const answer = await checkApplicationRole(
            adminPool,
            ROLE_CHECK_TIMEOUT_MS,
            'ADMIN_DATABASE_URL',
          );
          adminRoleChecked = answer === 'ok';
          return answer;
        },
      });
    }
    // Every machine counts in one table, so a caller has one limit however many there are
    // (ADR 0094).
    const rateLimitStore = createPostgresStore({ pool: pools.limiter, hashKey, logger });
    const db = createDb(pools.main);
    const auth = createAuth({ db, secret: authSecret, logger });
    const identity = { db, auth, ready: () => roleChecked };
    const admin = adminPool && {
      ...media,
      db: createDb(adminPool),
      origin: adminSettings.origin,
      ready: () => adminRoleChecked,
    };
    const app = createApp({
      commit,
      logger,
      reporter,
      clientIpHeader,
      rateLimitStore,
      identity,
      admin,
    });
    logger.info(`admin console: ${admin === undefined ? 'off' : 'on'}`);
    server = await startServer(app.fetch, { port, hostname: '0.0.0.0', logger });
  } catch (error) {
    // A refused role or a port it can't take: an idle connection would keep the process up.
    await within(
      pools.end().catch(() => undefined),
      POOLS_END_MS,
    );
    throw error;
  }
  logger.info(`api listening on 0.0.0.0:${String(server.port)}, commit ${commit}`);
  announceClientAddress(logger, clientIpHeader);
  control = stopOnSignals(server, {
    on: (signal, listener) => process.on(signal, listener),
    deadlineMs: SHUTDOWN_DEADLINE_MS,
    // After the server has stopped, the pools close while the reporter sends what it holds
    // (`closeBeforeExit`), then the process exits even if a connection or a request to Sentry is
    // still open: its socket would keep Node running (ADR 0087).
    exit: (code) => {
      void closeBeforeExit(pools, reporter).finally(() => process.exit(code));
    },
    log: (line) => {
      logger.info(line);
    },
  });
}

// Runs before new machines take traffic (FND-07b), from the same image (ADR 0080).
async function migrate(): Promise<void> {
  const dir = fileURLToPath(new URL('../migrations', import.meta.url));
  // Node is PID 1 in the container, where a signal with no handler is ignored.
  const stop = new AbortController();
  process.once('SIGTERM', () => {
    stop.abort('SIGTERM');
  });
  process.once('SIGINT', () => {
    stop.abort('SIGINT');
  });
  const code = await runMigrate({ env: process.env, dir, log, signal: stop.signal });
  // A stopped run may leave a connection attempt that pg can't interrupt; don't wait for it.
  if (stop.signal.aborted) process.exit(code);
  process.exitCode = code;
}

// One image, one process type per command (ADR 0051). `worker` arrives with the first job ticket.
const commands: Readonly<Record<string, () => Promise<void>>> = { api, migrate };

const name = process.argv[2] ?? '';
const command = Object.hasOwn(commands, name) ? commands[name] : undefined;
if (command === undefined) {
  console.error(`usage: node apps/api/src/main.ts ${Object.keys(commands).join('|')}`);
  process.exitCode = 64;
} else {
  try {
    const flag = unsafeNodeFlag(process.execArgv, process.env.NODE_OPTIONS);
    if (flag !== undefined) {
      throw new ConfigError(
        `${flag} makes a crash print its message: remove it from NODE_OPTIONS or Node's flags.`,
      );
    }
    await command();
  } catch (error) {
    // A setting or Node flag it can't use, or a port it can't take: say which, then stop. Our
    // ConfigError's message names the setting and never its value; any other could quote a row.
    console.error(startFailure(error));
    process.exitCode = 1;
  }
}

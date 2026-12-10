// The image's entry point: `node apps/api/src/main.ts <command>` (ADR 0079). Node is started
// directly, so it is PID 1 and receives the platform's stop signal itself.
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { ConfigError, readClientIpHeader, readCommit, readPort, readSentry } from './env.ts';
import { announceClientAddress } from './http/client-address.ts';
import { runMigrate } from './migrate.ts';
import { describeCrash, handleProcessCrashes } from './observability/crash.ts';
import { createLogger } from './observability/log.ts';
import { REPORTER_CLOSE_MS, loadReporter } from './observability/reporter.ts';
import { SHUTDOWN_DEADLINE_MS, startServer, stopOnSignals } from './server.ts';

// Before any command runs: a crash prints its error's name and frames, never its message (BE-08).
const crashes = handleProcessCrashes();

const log = (line: string): void => {
  console.log(line);
};

async function api(): Promise<void> {
  const port = readPort(process.env);
  const commit = readCommit(process.env);
  const clientIpHeader = readClientIpHeader(process.env);
  const sentry = readSentry(process.env);
  // The API logs JSON lines (ADR 0087); the smoke finds the stop's text inside `msg`.
  const logger = createLogger(console.log, Date.now);
  // Without SENTRY_DSN the Sentry SDK is never imported (ADR 0087).
  const reporter = await loadReporter(sentry, commit);
  crashes.reportTo(reporter);
  logger.info(`sentry: ${reporter.enabled ? 'on' : 'off'}`);
  const app = createApp({ commit, logger, reporter, clientIpHeader });
  const server = await startServer(app.fetch, { port, hostname: '0.0.0.0', logger });
  logger.info(`api listening on 0.0.0.0:${String(server.port)}, commit ${commit}`);
  announceClientAddress(logger, clientIpHeader);
  stopOnSignals(server, {
    on: (signal, listener) => process.on(signal, listener),
    deadlineMs: SHUTDOWN_DEADLINE_MS,
    // The reporter sends what it holds after the server has stopped, then the process exits
    // even if a request to Sentry is still open: its socket would keep Node running (ADR 0087).
    exit: (code) => {
      void reporter.close(REPORTER_CLOSE_MS).finally(() => process.exit(code));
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
    await command();
  } catch (error) {
    // A setting it can't use, or a port it can't take: say which, then stop. Our ConfigError's
    // message names the setting and never its value; any other message could quote a row.
    console.error(
      error instanceof ConfigError ? error.message : describeCrash(error, 'start-up failed'),
    );
    process.exitCode = 1;
  }
}

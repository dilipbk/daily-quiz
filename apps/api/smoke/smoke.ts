// The API image's smoke test (FND-07a). The laptop and CI run this same script:
//   pnpm --filter @repo/api smoke
// It builds the image, checks its Node and time-zone data, starts Postgres, runs the migration
// step in its failure and success cases (a stop signal and a dropped session among them),
// starts the API, probes /health, the routes that need a player, /openapi.json and BE-01's
// done-when, starts it again with Sentry on, stops it with SIGTERM and tears everything down,
// the image included. It stops at the first failure. Docker is needed; nothing else is.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { connect } from 'node:net';
import type { Socket } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configSchema, endpointList, problemSchema } from '@repo/contracts';
import { probeConfig, probeLineText } from './api-checks.ts';
import { runtimeMismatches, timeZoneFailures, type RuntimeReport } from './checks.ts';
import { jsonOf, openApiPath, pathOf } from './helpers.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const here = fileURLToPath(new URL('.', import.meta.url));
// Unique to the run, so two checkouts on one machine never test each other's image or containers.
const runId = `${String(process.pid)}-${randomBytes(3).toString('hex')}`;
const image = `daily-quiz-api:smoke-${runId}`;
const project = `daily-quiz-smoke-${runId}`;
const composeFile = join(root, 'apps/api/compose.yaml');
const apiUid = '10001';
// Node is 144 MB and Debian slim about 80 MB; the API's own dependencies are a few tens of MB.
// The image was 308 MB on arm64 and 286 MB on x64 on 2026-11-23. A dependency install that
// pulls in another workspace project (the mobile app) shows up here first.
const IMAGE_BUDGET_MB = 400;
const mountedMigrations = '/app/apps/api/migrations';
const urlOf = (database: string): string =>
  `postgresql://postgres:postgres@postgres:5432/${database}?sslmode=disable`;
// Never a real password: the unreachable case checks that the step never prints it.
const unreachableUrl = 'postgresql://smoke:do-not-print@127.0.0.1:1/none?sslmode=disable';
// A DSN whose host is the container's own closed port: the SDK loads and nothing is ever received.
const closedPortDsn = 'http://smoke@127.0.0.1:9/1';
const forgedCredentials = {
  Authorization: 'Bearer forged',
  Cookie: 'session=forged',
  'X-Player-Id': '1',
};

interface Result {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

class SmokeFailure extends Error {
  readonly result: Result | undefined;

  constructor(message: string, result?: Result) {
    super(message);
    this.result = result;
  }
}

let composeEnv: NodeJS.ProcessEnv = process.env;

// Every command is a program and an argument array, never a shell string.
function run(command: string, args: readonly string[]): Result {
  const result = spawnSync(command, args, {
    cwd: root,
    env: composeEnv,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  return { code: result.status ?? 1, stdout: result.stdout, stderr: result.stderr };
}

/** Like `run`, with the command's output shown as it happens (the image build). */
function runShown(command: string, args: readonly string[]): Result {
  const result = spawnSync(command, args, { cwd: root, env: composeEnv, stdio: 'inherit' });
  if (result.error) throw result.error;
  return { code: result.status ?? 1, stdout: '', stderr: '' };
}

function runAsync(command: string, args: readonly string[]): Promise<Result> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env: composeEnv });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

function ok(result: Result, what: string): string {
  if (result.code !== 0) throw new SmokeFailure(`${what} exited ${String(result.code)}`, result);
  return result.stdout.trim();
}

function check(condition: boolean, message: string, result?: Result): void {
  if (!condition) throw new SmokeFailure(message, result);
}

const compose = (...args: string[]): string[] => [
  'compose',
  '-f',
  composeFile,
  '-p',
  project,
  ...args,
];

/** `migrate` in its own container on the compose network, against `database`. */
function migrateArgs(database: string, fixture?: string, containerName?: string): string[] {
  const mount =
    fixture === undefined
      ? []
      : ['-v', `${join(here, 'fixtures', fixture)}:${mountedMigrations}:ro`];
  const name = containerName === undefined ? [] : ['--name', containerName];
  return compose(
    'run',
    '--rm',
    '--no-deps',
    ...name,
    '-e',
    `MIGRATION_DATABASE_URL=${urlOf(database)}`,
    ...mount,
    'migrate',
  );
}

/** Waits until `query` on `database` answers 1: a deadline, not a sleep. */
async function waitUntil(database: string, query: string, failure: string): Promise<void> {
  const deadline = performance.now() + 30_000;
  while (sql(database, query) !== '1') {
    check(performance.now() < deadline, failure);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

const lockHeld = "SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND granted";
const lockCount = "SELECT count(*) FROM pg_locks WHERE locktype = 'advisory'";
/** The sample fixture's third migration is running: the first two are committed. */
const holdingLock = (database: string): string =>
  `SELECT count(*) FROM pg_stat_activity WHERE datname = '${database}' AND state = 'active' AND query LIKE '%pg_sleep%' AND application_name = 'daily-quiz-migrate'`;
const lastLine = (result: Result): string =>
  (result.stdout + result.stderr).trim().split('\n').at(-1) ?? '';

function sql(database: string, query: string): string {
  return ok(
    run(
      'docker',
      compose(
        'exec',
        '-T',
        'postgres',
        'psql',
        '-U',
        'postgres',
        '-d',
        database,
        '-v',
        'ON_ERROR_STOP=1',
        '-tAc',
        query,
      ),
    ),
    `psql on ${database}`,
  );
}

/** A request to the API, its body read as text. */
async function request(
  url: string,
  init: { method?: string; headers?: Record<string, string> } = {},
): Promise<{ readonly response: Response; readonly text: string }> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  return { response, text: await response.text() };
}

/** Whether the API's JSON log lines hold one whose `msg` is `msg`. */
const logged = (logs: string, msg: string): boolean =>
  logs.split('\n').some((line) => (jsonOf(line) as { msg?: unknown } | undefined)?.msg === msg);

const detail = (line: string): void => {
  console.log(`    ${line}`);
};
const seconds = (since: number): string => `${((performance.now() - since) / 1000).toFixed(1)} s`;
const summary: string[] = [];

/**
 * A raw connection to `base` (`http://host:port`), for what `fetch` can't send. The smoke runs
 * on its own against the image and imports nothing from the test suite, so this and
 * `closesWithin` are its own small copies of what `tests/sockets.ts` offers the tests.
 */
async function rawConnection(base: string): Promise<{
  readonly socket: Socket;
  readonly received: () => string;
  readonly closed: Promise<void>;
}> {
  const { hostname, port } = new URL(base);
  const socket = connect({ host: hostname, port: Number(port) });
  socket.on('error', () => undefined);
  let received = '';
  socket.setEncoding('latin1');
  socket.on('data', (chunk: string) => (received += chunk));
  const closed = new Promise<void>((resolve) => {
    socket.once('close', () => {
      resolve();
    });
  });
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('error', reject);
  });
  return { socket, received: () => received, closed };
}

/** Whether `closed` settles within `ms`. */
async function closesWithin(closed: Promise<void>, ms: number): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
    }, ms);
  });
  try {
    return await Promise.race([closed.then(() => true), late]);
  } finally {
    clearTimeout(timer);
  }
}

async function step(name: string, body: () => void | Promise<void>): Promise<void> {
  console.log(`▶ ${name}`);
  const started = performance.now();
  await body();
  console.log(`✓ ${name} (${seconds(started)})`);
}

async function smoke(): Promise<void> {
  const pinned = (
    JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      devEngines: { runtime: { version: string } };
    }
  ).devEngines.runtime.version;
  const commit = ok(run('git', ['rev-parse', 'HEAD']), 'git rev-parse');
  // The API's settings as a fresh platform has them, whatever this shell holds: Sentry off, and
  // the limit keyed on the socket's address. A step sets SENTRY_DSN for the second run.
  composeEnv = {
    ...process.env,
    API_IMAGE: image,
    API_HOST_PORT: '0',
    GIT_COMMIT: commit,
    SENTRY_DSN: '',
    SENTRY_ENVIRONMENT: '',
    CLIENT_IP_HEADER: '',
  };
  let workspace: RuntimeReport | undefined;
  let api = '';

  await step('preflight', () => {
    detail(
      `docker ${ok(run('docker', ['version', '--format', '{{.Server.Version}} {{.Server.Arch}}']), 'docker version')}`,
    );
    detail(
      `compose ${ok(run('docker', ['compose', 'version', '--short']), 'docker compose version')}`,
    );
    workspace = JSON.parse(
      ok(run(process.execPath, [join(here, 'tz-check.ts')]), 'tz-check on the workspace Node'),
    ) as RuntimeReport;
    detail(`workspace ${JSON.stringify(workspace)}`);
    detail(`package.json pins Node ${pinned}; commit ${commit}`);
  });

  await step('build the image (one command, from the repository root)', () => {
    const started = performance.now();
    ok(
      runShown('docker', [
        'build',
        '--progress=plain',
        '-f',
        'apps/api/Dockerfile',
        '--build-arg',
        `GIT_COMMIT=${commit}`,
        '-t',
        image,
        '.',
      ]),
      'docker build',
    );
    const bytes = Number(
      ok(
        run('docker', ['image', 'inspect', '--format', '{{.Size}}', image]),
        'docker image inspect',
      ),
    );
    const megabytes = Math.round(bytes / 1e6);
    summary.push(`build ${seconds(started)}`, `image ${String(megabytes)} MB`);
    check(
      megabytes <= IMAGE_BUDGET_MB,
      `the image is ${String(megabytes)} MB, over its ${String(IMAGE_BUDGET_MB)} MB budget: it holds more than @repo/api needs`,
    );
  });

  await step(
    'Node, ICU and time-zone data inside the image equal the workspace pin (ADR 0001, 0005)',
    () => {
      const result = run('docker', [
        'run',
        '--rm',
        '--entrypoint',
        'node',
        '-v',
        `${join(here, 'tz-check.ts')}:/app/apps/api/smoke/tz-check.ts:ro`,
        image,
        'apps/api/smoke/tz-check.ts',
      ]);
      const inImage = JSON.parse(ok(result, 'tz-check inside the image')) as RuntimeReport;
      detail(`image     ${JSON.stringify(inImage)}`);
      if (workspace === undefined) throw new SmokeFailure('no workspace report');
      const problems = [
        ...runtimeMismatches(pinned, workspace, inImage),
        ...timeZoneFailures(inImage),
      ];
      for (const key of ['vancouver', 'kiritimati', 'coyhaique', 'unknownZone'] as const) {
        if (inImage[key] !== workspace[key])
          problems.push(`${key}: image ${inImage[key]}, workspace ${workspace[key]}`);
      }
      check(problems.length === 0, problems.join('; '));
    },
  );

  await step('start Postgres', () => {
    ok(run('docker', compose('up', '--detach', '--wait', 'postgres')), 'compose up postgres');
    for (const database of ['broken', 'leaky', 'sample', 'stopped', 'dropped']) {
      sql('app', `CREATE DATABASE ${database}`);
    }
    detail(sql('app', 'SHOW server_version'));
  });

  await step('migrate exits non-zero on an unreachable database and never prints its URL', () => {
    const result = run('docker', [
      'run',
      '--rm',
      '-e',
      `MIGRATION_DATABASE_URL=${unreachableUrl}`,
      image,
      'migrate',
    ]);
    const output = result.stdout + result.stderr;
    detail(output.trim());
    check(result.code !== 0, 'migrate exited 0 on an unreachable database', result);
    check(!output.includes('do-not-print'), 'migrate printed the connection string', result);
  });

  await step('a migration that fails halfway exits non-zero and leaves nothing behind', () => {
    const result = run('docker', migrateArgs('broken', 'migrations-broken'));
    detail(
      `exit ${String(result.code)}: ${(result.stdout + result.stderr).trim().split('\n').at(-1) ?? ''}`,
    );
    check(result.code !== 0, 'migrate exited 0 on a broken migration', result);
    // The failure must be the broken migration's, rolled back, not an earlier one. 42601 is
    // Postgres's syntax_error; the line names it, never the driver's message (BE-20).
    const output = result.stdout + result.stderr;
    check(
      output.includes('migrate failed: SQLSTATE 42601 in migration 2_broken (message withheld)') &&
        output.includes('Rolling back attempted migration'),
      'migrate failed for another reason than the broken migration',
      result,
    );
    const left = sql(
      'broken',
      "SELECT concat_ws(',', to_regclass('smoke_ok'), to_regclass('smoke_half'), to_regclass('pgmigrations'))",
    );
    // node-pg-migrate creates its history table before the run's transaction; nothing else stays.
    const recorded = left.includes('pgmigrations')
      ? sql('broken', 'SELECT count(*) FROM pgmigrations')
      : '0';
    detail(`tables left: ${left === '' ? 'none' : left}; migrations recorded: ${recorded}`);
    check(!left.includes('smoke_'), `the failed run left ${left}`);
    check(recorded === '0', `the failed run recorded ${recorded} migrations`);
  });

  await step('a migration that fails on a row prints its SQLSTATE and name, never the row', () => {
    const result = run('docker', migrateArgs('leaky', 'migrations-leaky'));
    const output = result.stdout + result.stderr;
    detail(`exit ${String(result.code)}: ${lastLine(result)}`);
    // 1, as for every failure: the exit code is unchanged (ADR 0080, BE-20).
    check(result.code === 1, `migrate exited ${String(result.code)}, not 1`, result);
    // 22P02 is invalid_text_representation, whose message quotes the value (ADR 0097).
    check(
      output.includes('migrate failed: SQLSTATE 22P02 in migration 2_cast_refs (message withheld)'),
      'no failure line with the SQLSTATE and the migration',
      result,
    );
    // Neither our line nor node-pg-migrate's own output, which quotes the driver's message.
    check(!output.includes('BE20-row-value-7f3a'), 'migrate printed the row value', result);
    check(!output.includes('invalid input syntax'), "migrate printed the driver's message", result);
  });

  await step(
    'an index built concurrently; a second run at the same time is refused; a third changes nothing',
    async () => {
      const first = runAsync('docker', migrateArgs('sample', 'migrations-sample'));
      await waitUntil('sample', lockHeld, 'the first run never took the advisory lock');
      const second = run('docker', migrateArgs('sample', 'migrations-sample'));
      detail(
        `second run: exit ${String(second.code)}: ${(second.stdout + second.stderr).trim().split('\n').at(-1) ?? ''}`,
      );
      check(second.code !== 0, 'a second run beside the first exited 0', second);
      check(
        (second.stdout + second.stderr).includes('another run holds the migration lock'),
        'the second run failed for another reason',
        second,
      );
      const firstResult = await first;
      ok(firstResult, 'the first run');
      detail(`first run: ${firstResult.stdout.trim().split('\n').at(-1) ?? ''}`);
      check(
        sql('sample', 'SELECT count(*) FROM pgmigrations') === '3',
        'the first run did not record three migrations',
      );
      check(
        sql(
          'sample',
          "SELECT indisvalid FROM pg_index WHERE indexrelid = 'smoke_sample_label'::regclass",
        ) === 't',
        'the concurrent index is not valid',
      );
      detail('smoke_sample_label is valid');
      ok(run('docker', migrateArgs('sample', 'migrations-sample')), 'a third run');
      check(
        sql('sample', 'SELECT count(*) FROM pgmigrations') === '3',
        'a third run applied something',
      );
    },
  );

  await step(
    'SIGTERM mid-migration rolls back, releases the lock and exits 143 at once',
    async () => {
      const container = `${project}-migrate-stopped`;
      const running = runAsync('docker', migrateArgs('stopped', 'migrations-sample', container));
      await waitUntil(
        'stopped',
        holdingLock('stopped'),
        'the run never reached its third migration',
      );
      const started = performance.now();
      ok(run('docker', ['stop', '--timeout', '10', container]), 'docker stop');
      const result = await running;
      const elapsed = performance.now() - started;
      detail(
        `exit ${String(result.code)} after ${(elapsed / 1000).toFixed(1)} s: ${lastLine(result)}`,
      );
      check(
        result.code === 143,
        `migrate exited ${String(result.code)} on SIGTERM, not 143`,
        result,
      );
      check(elapsed < 5_000, 'migrate took longer to stop than Fly allows (5 s)', result);
      check(sql('stopped', lockCount) === '0', 'the advisory lock is still held', result);
      const recorded = sql('stopped', 'SELECT count(*) FROM pgmigrations');
      detail(`committed before the stop: ${recorded} of 3; lock released`);
      check(recorded === '2', `the stopped run recorded ${recorded} migrations, not 2`, result);
      ok(run('docker', migrateArgs('stopped', 'migrations-sample')), 'the run after the stop');
      check(
        sql('stopped', 'SELECT count(*) FROM pgmigrations') === '3',
        'the next run did not finish',
      );
    },
  );

  await step('a session the server ends mid-run gives one failure line, not a crash', async () => {
    const running = runAsync('docker', migrateArgs('dropped', 'migrations-sample'));
    await waitUntil('dropped', holdingLock('dropped'), 'the run never reached its third migration');
    sql(
      'app',
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'dropped' AND application_name = 'daily-quiz-migrate'",
    );
    const result = await running;
    const output = result.stdout + result.stderr;
    detail(`exit ${String(result.code)}: ${lastLine(result)}`);
    check(result.code === 1, `migrate exited ${String(result.code)}, not 1`, result);
    check(/^migrate failed: /m.test(output), 'no "migrate failed" line', result);
    check(
      !output.includes("Unhandled 'error' event") && !/\n\s+at /.test(output),
      'migrate crashed with a stack trace',
      result,
    );
    check(sql('dropped', lockCount) === '0', 'the advisory lock is still held', result);
  });

  await step('the real migrations on an empty database, twice: exit 0, then no change', () => {
    const dump = (): string =>
      ok(
        run(
          'docker',
          compose('exec', '-T', 'postgres', 'pg_dump', '-U', 'postgres', '--schema-only', 'app'),
        ),
        'pg_dump',
      )
        .split('\n')
        .filter((line) => !/^\\(un)?restrict /.test(line)) // a random key per dump since Postgres 18
        .join('\n');
    const first = run('docker', migrateArgs('app'));
    if (first.code !== 0)
      throw new SmokeFailure(
        'migrate failed on the real folder: stopping before the API starts',
        first,
      );
    detail(first.stdout.trim().split('\n').at(-1) ?? '');
    const before = dump();
    ok(run('docker', migrateArgs('app')), 'the second run');
    check(dump() === before, 'the second run changed the schema');
    detail(
      `${sql('app', 'SELECT count(*) FROM pgmigrations')} migrations recorded, schema unchanged`,
    );
  });

  await step('the API answers /health as a non-root user, with Node as PID 1', async () => {
    const started = performance.now();
    ok(
      run(
        'docker',
        compose('up', '--detach', '--wait', '--wait-timeout', '30', '--no-deps', 'api'),
      ),
      'compose up api',
    );
    summary.push(`healthy ${seconds(started)} after up`);
    api = `http://${ok(run('docker', compose('port', 'api', '3000')), 'compose port')}`;
    const response = await fetch(`${api}/health`, {
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json()) as { status?: string; commit?: string };
    detail(
      `GET /health ${String(response.status)} cache-control: ${response.headers.get('cache-control') ?? '-'} ${JSON.stringify(body)}`,
    );
    check(response.status === 200, `/health answered ${String(response.status)}`);
    check(response.headers.get('cache-control') === 'no-store', '/health may be cached');
    check(
      body.status === 'ok' && body.commit === commit,
      `/health reported ${JSON.stringify(body)}`,
    );
    const uid = ok(
      run('docker', compose('exec', '-T', 'api', 'node', '-p', 'process.getuid()')),
      'uid',
    );
    const pid1 = ok(run('docker', compose('exec', '-T', 'api', 'cat', '/proc/1/cmdline')), 'PID 1')
      .replaceAll('\0', ' ')
      .trim();
    detail(`uid ${uid}; PID 1: ${pid1}`);
    check(uid === apiUid, `the API runs as uid ${uid}`);
    check(pid1 === 'node apps/api/src/main.ts api', `PID 1 is ${pid1}`);
  });

  // The image as main.ts composes it, which registry.test.ts can't see (PM review, must-change 3).
  await step('no route that needs a player answers anything but 401', async () => {
    const personal = endpointList.filter((endpoint) => endpoint.access !== 'public');
    check(personal.length > 0, 'the registry has no route that needs a player');
    for (const endpoint of personal) {
      const route = `${endpoint.method} ${endpoint.path}`;
      const answers: string[] = [];
      for (const headers of [{}, forgedCredentials]) {
        const { response, text } = await request(`${api}${pathOf(endpoint)}`, {
          method: endpoint.method,
          headers,
        });
        const problem = problemSchema.safeParse(jsonOf(text));
        const code = problem.success ? problem.data.code : 'no problem body';
        answers.push(`${String(response.status)} ${code}`);
        check(
          response.status === 401 &&
            code === 'unauthenticated' &&
            response.headers.get('www-authenticate') === 'Bearer',
          `${route} answered ${String(response.status)} ${code}${headers === forgedCredentials ? ' to forged credentials' : ''}`,
        );
      }
      detail(`${route}: ${answers.join('; forged: ')}`);
    }
  });

  // BE-07: @hono/node-server refuses this target itself; the server sends it through the app.
  await step(
    'a request the adapter refuses is answered 400 and closes its connection',
    async () => {
      const caller = await rawConnection(api);
      caller.socket.write(
        `POST /a\\b HTTP/1.1\r\nHost: localhost\r\nContent-Length: 1024\r\n\r\n${' '.repeat(1024)}`,
      );
      const closed = await closesWithin(caller.closed, 3_000);
      const received = caller.received();
      caller.socket.destroy();
      detail(`${received.split('\r\n', 1)[0] ?? '(nothing)'}; closed: ${String(closed)}`);
      check(received.startsWith('HTTP/1.1 400 '), 'the refused request was not answered 400');
      check(/^connection: close\r$/im.test(received), 'the answer did not say Connection: close');
      check(received.includes('"code":"invalid_request"'), 'the answer was not invalid_request');
      check(closed, 'the connection stayed open after the refusal');
    },
  );

  await step('/openapi.json is the 3.1.2 document', async () => {
    const { response, text } = await request(`${api}/openapi.json`);
    const document = jsonOf(text) as
      | { openapi?: unknown; paths?: Readonly<Record<string, Readonly<Record<string, unknown>>>> }
      | undefined;
    const operations = Object.entries(document?.paths ?? {})
      .flatMap(([path, byMethod]) =>
        Object.keys(byMethod).map((method) => `${method.toUpperCase()} ${path}`),
      )
      .sort();
    const registry = endpointList
      .map((endpoint) => `${endpoint.method} ${openApiPath(endpoint.path)}`)
      .sort();
    detail(
      `GET /openapi.json ${String(response.status)}: openapi ${String(document?.openapi)}, ${String(operations.length)} operations, ETag ${response.headers.get('etag') ?? '-'}`,
    );
    check(response.status === 200, `/openapi.json answered ${String(response.status)}`);
    check(document?.openapi === '3.1.2', 'the document is not OpenAPI 3.1.2');
    check(
      operations.join() === registry.join(),
      `its operations are not the registry's: ${operations.join(', ')}`,
    );
  });

  await step("BE-01's done-when against the container", async () => {
    const lines = await probeConfig(api);
    for (const line of lines) detail(probeLineText(line));
    const failed = lines.filter((line) => !line.ok).map((line) => line.name);
    check(failed.length === 0, `the probe failed: ${failed.join('; ')}`);
  });

  await step('/health still answers after the limit is reached', async () => {
    const config = await request(`${api}/config`);
    const health = await request(`${api}/health`);
    detail(
      `GET /config ${String(config.response.status)}; GET /health ${String(health.response.status)} ${health.text}`,
    );
    check(config.response.status === 429, `/config answered ${String(config.response.status)}`);
    check(health.response.status === 200, `/health answered ${String(health.response.status)}`);
  });

  await step(
    'with SENTRY_DSN aimed at a closed port the API starts, answers /config and logs sentry: on',
    async () => {
      const first = ok(run('docker', compose('logs', '--no-log-prefix', 'api')), 'compose logs');
      check(logged(first, 'sentry: off'), 'the first run did not log sentry: off');
      detail('the first run logged sentry: off');
      composeEnv = { ...composeEnv, SENTRY_DSN: closedPortDsn, SENTRY_ENVIRONMENT: 'development' };
      const started = performance.now();
      ok(
        run(
          'docker',
          compose(
            'up',
            '--detach',
            '--wait',
            '--wait-timeout',
            '30',
            '--no-deps',
            '--force-recreate',
            'api',
          ),
        ),
        'compose up api with SENTRY_DSN',
      );
      summary.push(`healthy with Sentry on ${seconds(started)} after up`);
      api = `http://${ok(run('docker', compose('port', 'api', '3000')), 'compose port')}`;
      const { response, text } = await request(`${api}/config`);
      const config = configSchema.safeParse(jsonOf(text));
      detail(
        `GET /config ${String(response.status)}${config.success ? `, version ${config.data.version}` : ''}`,
      );
      check(
        response.status === 200 && config.success,
        `/config answered ${String(response.status)} with Sentry on`,
      );
      const logs = ok(run('docker', compose('logs', '--no-log-prefix', 'api')), 'compose logs');
      check(logged(logs, 'sentry: on'), 'the API did not log sentry: on');
      detail('this run logged sentry: on');
    },
  );

  // The API the step before started, with Sentry on: the stop also closes the reporter. A
  // connection that has sent half a request head must not hold the stop to its deadline (BE-07).
  await step('SIGTERM stops the API cleanly, with a half-sent request head open', async () => {
    const caller = await rawConnection(api);
    caller.socket.write('GET /health HTTP/1.1\r\nHost: loc');
    await new Promise((resolve) => setTimeout(resolve, 200));
    const started = performance.now();
    ok(run('docker', compose('stop', '--timeout', '10', 'api')), 'compose stop');
    const stoppedMs = performance.now() - started;
    const stopped = seconds(started);
    caller.socket.destroy();
    const container = ok(run('docker', compose('ps', '--all', '--quiet', 'api')), 'compose ps');
    const code = ok(
      run('docker', ['inspect', '--format', '{{.State.ExitCode}}', container]),
      'docker inspect',
    );
    const logs = ok(run('docker', compose('logs', '--no-log-prefix', 'api')), 'compose logs');
    detail(logs.split('\n').slice(-2).join(' | '));
    summary.push(`stop ${stopped}`);
    check(code === '0', `the API exited ${code} on SIGTERM`);
    // The API's own deadline is 4 s; a stop that waited for the half-sent head would take it.
    check(stoppedMs < 3_000, `the stop took ${stopped}, as if it waited for the deadline`);
    check(
      logs.includes('stopping on SIGTERM') && logs.includes('stopped (clean)'),
      'the API did not report a clean stop',
    );
  });
}

function teardown(): void {
  run('docker', compose('down', '--volumes', '--remove-orphans', '--timeout', '0'));
  run('docker', ['image', 'rm', '--force', image]);
}

for (const [signal, code] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
] as const) {
  process.on(signal, () => {
    teardown();
    process.exit(code);
  });
}

const started = performance.now();
try {
  await smoke();
  console.log(`\nAPI smoke passed in ${seconds(started)}: ${summary.join(', ')}`);
} catch (error) {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  if (error instanceof SmokeFailure && error.result !== undefined) {
    const output = `${error.result.stdout}\n${error.result.stderr}`.trim();
    if (output !== '')
      console.error(
        output
          .split('\n')
          .map((line) => `    ${line}`)
          .join('\n'),
      );
  }
  process.exitCode = 1;
} finally {
  teardown();
}

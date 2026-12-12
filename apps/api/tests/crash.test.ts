import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ConfigError } from '../src/env.ts';
import { NonErrorThrown } from '../src/http/problem.ts';
import { describeCrash, handleCrashes, unsafeNodeFlag } from '../src/observability/crash.ts';
import type { CrashOptions } from '../src/observability/crash.ts';
import type { CrashOrigin, ErrorReporter } from '../src/observability/reporter.ts';
import { envelopeSink, eventsOf, recordingReporter } from './support.ts';

// A crash prints the error's name and frames to stderr, never its message: a message can quote a
// database row, and roadmap §7 keeps personal data out of logs (ADR 0087, BE-08).

/** In every crash's message: a row, and a line shaped like a frame, which must not become one. */
const MESSAGE = 'do-not-print-1 alice@example.com\n    at do-not-print-2 (do-not-print-3.ts:1:1)';
const MARKER = 'do-not-print';

const mainPath = fileURLToPath(new URL('../src/main.ts', import.meta.url));
const crashModule = new URL('../src/observability/crash.ts', import.meta.url).href;
const crashOnSignal = new URL('fixtures/crash-on-signal.ts', import.meta.url).href;

describe('describeCrash', () => {
  it('gives the heading, the name and the frames V8 wrote, and no line of the message', () => {
    const text = describeCrash(new TypeError(MESSAGE), 'uncaught exception');

    const [first, ...frames] = text.split('\n');
    expect(first).toBe('uncaught exception: TypeError (message withheld)');
    expect(frames).not.toEqual([]);
    for (const line of frames) expect(line).toMatch(/^ {4}at /);
    expect(frames[0]).toContain('/tests/crash.test.ts:');
    expect(text).not.toContain(MARKER);
  });

  it.each([
    { kind: 'a cause', thrown: new Error(MESSAGE, { cause: new Error(MESSAGE) }), name: 'Error' },
    {
      kind: 'the errors of an AggregateError',
      thrown: new AggregateError([new Error(MESSAGE), `${MARKER} as a value`], MESSAGE),
      name: 'AggregateError',
    },
  ])('leaves out $kind, messages and all', ({ thrown, name }) => {
    const text = describeCrash(thrown, 'uncaught exception');

    expect(text).toMatch(
      new RegExp(`^uncaught exception: ${name} \\(message withheld\\)\n {4}at `),
    );
    expect(text).not.toContain(MARKER);
  });

  it.each([
    { kind: 'a string', thrown: `${MARKER} as a string` },
    { kind: 'an object', thrown: { name: MARKER, message: MESSAGE, stack: MESSAGE } },
    { kind: 'null', thrown: null },
    { kind: 'undefined', thrown: undefined },
    { kind: 'a number', thrown: 42 },
  ])('says only that $kind is not an Error', ({ thrown }) => {
    const text = describeCrash(thrown, 'unhandled rejection');

    expect(text).toBe('unhandled rejection: a value that is not an Error (withheld)');
  });

  it.each([
    { kind: 'an address', name: `${MARKER}@example.com` },
    { kind: 'words', name: `${MARKER} name` },
    { kind: 'nothing', name: '' },
    { kind: 'a leading digit', name: '1Error' },
    { kind: '65 characters', name: `E${'x'.repeat(64)}` },
  ])('withholds a name that is not an identifier of at most 64 characters: $kind', ({ name }) => {
    const error = new Error(MESSAGE);
    error.name = name;

    const text = describeCrash(error, 'uncaught exception');

    // Frames when the stack's header is `String(error)`; an empty name may be written otherwise.
    expect(text.split('\n')[0]).toMatch(
      /^uncaught exception: \[name withheld\] \(message withheld(?:, no frames)?\)$/,
    );
    if (name !== '') expect(text).not.toContain(name);
    expect(text).not.toContain(MARKER);
  });

  it.each([
    { name: 'TypeError', thrown: new TypeError(MESSAGE) },
    { name: 'NonErrorThrown', thrown: new NonErrorThrown() },
    { name: 'ConfigError', thrown: new ConfigError(MESSAGE) },
  ])('keeps a name that code gave: $name', ({ name, thrown }) => {
    expect(describeCrash(thrown, 'uncaught exception')).toMatch(
      new RegExp(`^uncaught exception: ${name} \\(message withheld\\)\n {4}at `),
    );
  });

  it.each([
    {
      kind: "a Node system error's code",
      thrown: Object.assign(new Error(MESSAGE), { code: 'ECONNREFUSED' }),
      first: 'uncaught exception: Error, code ECONNREFUSED (message withheld)',
    },
    {
      kind: 'the SQLSTATE of a database error it wraps',
      thrown: new Error(MESSAGE, {
        cause: Object.assign(new Error(MESSAGE), { code: '23505', severity: 'ERROR' }),
      }),
      first: 'uncaught exception: Error, sqlstate 23505 (message withheld)',
    },
    {
      kind: 'no code set from data',
      thrown: Object.assign(new Error(MESSAGE), { code: `${MARKER}@example.com` }),
      first: 'uncaught exception: Error (message withheld)',
    },
    {
      kind: 'no code that is not a string',
      thrown: Object.assign(new Error(MESSAGE), { code: 42 }),
      first: 'uncaught exception: Error (message withheld)',
    },
  ])('gives $kind', ({ thrown, first }) => {
    const text = describeCrash(thrown, 'uncaught exception');

    expect(text.split('\n')[0]).toBe(first);
    expect(text).not.toContain(MARKER);
  });

  it("gives no line of the message as a frame when the error's own toString cuts it short", () => {
    class Cut extends Error {
      override toString(): string {
        return `${this.name}: ${this.message.split('\n')[0] ?? ''}`;
      }
    }

    const text = describeCrash(new Cut(MESSAGE), 'uncaught exception');

    expect(text).toMatch(
      /^uncaught exception: Error \(message withheld\)\n {4}at .*crash\.test\.ts:/,
    );
    expect(text).not.toContain(MARKER);
  });

  it.each([
    {
      kind: 'its message changed after the stack was written',
      make: () => {
        const error = new Error(MESSAGE);
        // Reading the stack is what writes it, with the message of the moment.
        expect(error.stack).toContain(MARKER);
        error.message = 'later';
        return error;
      },
    },
    {
      kind: 'its stack was written by something else',
      make: () => {
        const error = new Error('boom');
        error.stack = MESSAGE;
        return error;
      },
    },
  ])('gives no frames when $kind', ({ make }) => {
    expect(describeCrash(make(), 'uncaught exception')).toBe(
      'uncaught exception: Error (message withheld, no frames)',
    );
  });

  it.each([
    {
      kind: 'a stack getter that throws',
      make: () => {
        const error = new Error(MESSAGE);
        Object.defineProperty(error, 'stack', {
          get: () => {
            throw new Error(MESSAGE);
          },
        });
        return error;
      },
    },
    {
      kind: 'a name getter that throws',
      make: () => {
        const error = new Error(MESSAGE);
        Object.defineProperty(error, 'name', {
          get: () => {
            throw new Error(MESSAGE);
          },
        });
        return error;
      },
    },
    {
      kind: 'a revoked proxy',
      make: () => {
        const { proxy, revoke } = Proxy.revocable(new Error(MESSAGE), {});
        revoke();
        return proxy;
      },
    },
  ])('never throws, even for $kind', ({ make }) => {
    const thrown = make();

    let text = '';
    expect(() => {
      text = describeCrash(thrown, 'uncaught exception');
    }).not.toThrow();
    expect(text).toMatch(/^uncaught exception: /);
    expect(text).not.toContain(MARKER);
  });
});

describe('unsafeNodeFlag', () => {
  it.each([
    { from: 'NODE_OPTIONS', execArgv: [], nodeOptions: '--abort-on-uncaught-exception' },
    { from: 'underscores', execArgv: [], nodeOptions: '--abort_on_uncaught_exception' },
    {
      from: 'a quoted option',
      execArgv: [],
      nodeOptions: '--max-old-space-size=400 "--unhandled-rejections=warn"',
    },
    { from: 'a value after a space', execArgv: [], nodeOptions: '--unhandled-rejections warn' },
    { from: "Node's own flags", execArgv: ['--unhandled-rejections=warn'], nodeOptions: undefined },
  ])(
    'finds a flag under which a crash prints its message, from $from',
    ({ execArgv, nodeOptions }) => {
      expect(unsafeNodeFlag(execArgv, nodeOptions)).toMatch(/^--(abort|unhandled)/);
    },
  );

  it.each([
    { kind: 'nothing', execArgv: [], nodeOptions: undefined },
    {
      kind: 'an unrelated flag',
      execArgv: ['--import', 'x.ts'],
      nodeOptions: '--max-old-space-size=400',
    },
    { kind: 'a negated abort', execArgv: [], nodeOptions: '--no-abort-on-uncaught-exception' },
    {
      kind: 'a rejection mode that does not warn',
      execArgv: ['--unhandled-rejections=strict'],
      nodeOptions: '--unhandled-rejections=warn-with-error-code',
    },
  ])('finds none in $kind', ({ execArgv, nodeOptions }) => {
    expect(unsafeNodeFlag(execArgv, nodeOptions)).toBeUndefined();
  });
});

/** Settles what the handler started: promise callbacks and the I/O turn after them. */
function settle(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => undefined;
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}

/** A crash handler on a fake process: what it listens for, writes and exits with. */
function fakeProcess(options: Partial<CrashOptions> = {}) {
  const listeners = new Map<CrashOrigin, (thrown: unknown) => void>();
  const written: string[] = [];
  const exits: number[] = [];
  const handler = handleCrashes({
    on: (origin, listener) => {
      listeners.set(origin, listener);
    },
    write: (text) => {
      written.push(text);
      return Promise.resolve();
    },
    exit: (code) => {
      exits.push(code);
    },
    waitMs: 1_000,
    failLaterExits: () => undefined,
    ...options,
  });
  const crash = (origin: CrashOrigin, thrown: unknown): void => {
    const listener = listeners.get(origin);
    if (listener === undefined) throw new Error(`nothing listens for ${origin}`);
    listener(thrown);
  };
  return { handler, crash, listeners, written, exits };
}

describe('handleCrashes', () => {
  it('listens for uncaught exceptions and unhandled rejections', () => {
    const { listeners } = fakeProcess();

    expect([...listeners.keys()].sort()).toEqual(['uncaughtException', 'unhandledRejection']);
  });

  it.each([
    { origin: 'uncaughtException', heading: 'uncaught exception' },
    { origin: 'unhandledRejection', heading: 'unhandled rejection' },
  ] as const)(
    'an $origin is written as describeCrash gives it, reported as a crash, and exits 1 once the reporter has closed',
    async ({ origin, heading }) => {
      const closed = deferred();
      const reporter = recordingReporter();
      const closes: number[] = [];
      const { handler, crash, written, exits } = fakeProcess({ waitMs: 1_500 });
      handler.reportTo({
        ...reporter,
        close: (timeoutMs) => {
          closes.push(timeoutMs);
          return closed.promise;
        },
      });
      const thrown = new TypeError(MESSAGE);

      crash(origin, thrown);
      await settle();

      expect(written).toEqual([`${describeCrash(thrown, heading)}\n`]);
      expect(reporter.crashes).toEqual([{ thrown, origin }]);
      expect(closes).toEqual([1_500]);
      expect(exits).toEqual([]);
      closed.resolve();
      await settle();
      expect(exits).toEqual([1]);
    },
  );

  it('before reportTo, a crash is written and exits 1, reported nowhere', async () => {
    const { crash, written, exits } = fakeProcess();

    crash('uncaughtException', new Error(MESSAGE));
    await settle();

    expect(written).toHaveLength(1);
    expect(exits).toEqual([1]);
  });

  it('exits only once stderr has taken the text', async () => {
    const flushed = deferred();
    const { crash, exits } = fakeProcess({ write: () => flushed.promise });

    crash('uncaughtException', new Error(MESSAGE));
    await settle();
    expect(exits).toEqual([]);
    flushed.resolve();
    await settle();

    expect(exits).toEqual([1]);
  });

  it('exits 1 after waitMs when stderr and the reporter never finish', async () => {
    const never = new Promise<void>(() => undefined);
    const { handler, crash, exits } = fakeProcess({ write: () => never, waitMs: 20 });
    handler.reportTo({ ...recordingReporter(), close: () => never });

    crash('unhandledRejection', new Error(MESSAGE));
    await settle();
    expect(exits).toEqual([]);
    await new Promise((resolve) => setTimeout(resolve, 60));

    expect(exits).toEqual([1]);
  });

  it('a second crash, of either kind, writes, reports and exits nothing more', async () => {
    const reporter = recordingReporter();
    const { handler, crash, written, exits } = fakeProcess();
    handler.reportTo(reporter);

    crash('uncaughtException', new Error('first'));
    crash('unhandledRejection', new Error('second'));
    crash('uncaughtException', new Error('third'));
    await settle();

    expect(written).toHaveLength(1);
    expect(reporter.crashes).toHaveLength(1);
    expect(exits).toEqual([1]);
  });

  it('a throw in writing, reporting or closing never leaves the listener, and the process still exits 1', async () => {
    const throwing: ErrorReporter = {
      enabled: true,
      report: () => undefined,
      reportCrash: () => {
        throw new Error(MESSAGE);
      },
      close: () => Promise.reject(new Error(MESSAGE)),
    };
    const { handler, crash, exits } = fakeProcess({
      write: () => {
        throw new Error(MESSAGE);
      },
    });
    handler.reportTo(throwing);

    expect(() => {
      crash('uncaughtException', new Error(MESSAGE));
    }).not.toThrow();
    await settle();

    expect(exits).toEqual([1]);
  });
});

/** A port nothing listens on, for `main.ts api`, which refuses PORT=0. */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve();
    });
  });
  return typeof address === 'object' && address !== null ? address.port : 0;
}

/**
 * The environment without any Sentry setting of the test runner's, and with what the API needs to
 * start: a database nothing listens on, and a hash key made for the test.
 */
function cleanEnv(extra: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: 'postgresql://app_api@127.0.0.1:1/app',
    RATE_LIMIT_HASH_KEY: Buffer.alloc(32, 0x5a).toString('base64url'),
    AUTH_SECRET: Buffer.alloc(32, 0x5b).toString('base64url'),
    ...extra,
  };
  for (const name of Object.keys(env)) {
    if (name.startsWith('SENTRY_') && !(name in extra)) Reflect.deleteProperty(env, name);
  }
  return env;
}

interface Run {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Runs Node on its own, as the image does, and waits for its exit. `onStdout` sees all so far. */
function runNode(
  args: readonly string[],
  env: NodeJS.ProcessEnv,
  onStdout: (stdout: string, kill: (signal: NodeJS.Signals) => void) => void = () => undefined,
): Promise<Run> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk;
      onStdout(stdout, (signal) => child.kill(signal));
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.once('error', reject);
    child.once('close', (code, signal) => {
      resolve({ code, signal, stdout, stderr });
    });
  });
}

/** Starts `main.ts api` as the image does, crashes it once it listens, and waits for its exit. */
function crashApi(kind: 'exception' | 'rejection', env: NodeJS.ProcessEnv): Promise<Run> {
  let crashed = false;
  return runNode(
    ['--import', crashOnSignal, mainPath, 'api'],
    { ...env, CRASH_KIND: kind, CRASH_MESSAGE: MESSAGE },
    (stdout, kill) => {
      if (!crashed && stdout.includes('api listening on')) {
        crashed = true;
        kill('SIGUSR2');
      }
    },
  );
}

/** stderr names the error and gives its frames, with the fixture's among them. */
function expectNameAndFrames(stderr: string, heading: string): void {
  expect(stderr).toMatch(new RegExp(`^${heading} \\(message withheld\\)$`, 'm'));
  expect(stderr).toMatch(/^ {4}at .*\/tests\/fixtures\/crash-on-signal\.ts:\d+:\d+\)?$/m);
}

describe('main.ts api crashing in a process of its own', () => {
  const cases = [
    { kind: 'exception', heading: 'uncaught exception: TypeError' },
    { kind: 'rejection', heading: 'unhandled rejection: RangeError' },
  ] as const;

  it.each(cases)(
    'without SENTRY_DSN, an unhandled $kind prints its name and frames, not its message, and exits 1',
    async ({ kind, heading }) => {
      const run = await crashApi(kind, cleanEnv({ PORT: String(await freePort()) }));

      expect(run.stdout).toContain('sentry: off');
      expectNameAndFrames(run.stderr, heading);
      expect(run.stderr + run.stdout).not.toContain(MARKER);
      expect(run).toMatchObject({ code: 1, signal: null });
    },
    15_000,
  );

  it.each(cases)(
    'with SENTRY_DSN, an unhandled $kind prints the same, is sent as a fatal event without its message, and exits 1',
    async ({ kind, heading }) => {
      const sink = await envelopeSink();
      try {
        const run = await crashApi(
          kind,
          cleanEnv({
            PORT: String(await freePort()),
            SENTRY_DSN: sink.dsn,
            SENTRY_ENVIRONMENT: 'development',
          }),
        );

        expect(run.stdout).toContain('sentry: on');
        expectNameAndFrames(run.stderr, heading);
        expect(run.stderr + run.stdout).not.toContain(MARKER);
        expect(run).toMatchObject({ code: 1, signal: null });
        const events = eventsOf(sink.envelopes);
        expect(events).toHaveLength(1);
        expect(events[0]).toMatchObject({
          level: 'fatal',
          exception: {
            values: [
              {
                type: heading.split(': ')[1],
                value: '[withheld]',
                mechanism: {
                  type: `auto.node.on${kind === 'exception' ? 'uncaughtexception' : 'unhandledrejection'}`,
                  handled: false,
                },
              },
            ],
          },
        });
        expect(sink.envelopes.join('\n')).not.toContain(MARKER);
      } finally {
        await sink.close();
      }
    },
    15_000,
  );
});

describe('main.ts and the crash handler in a process of their own', () => {
  it.each([
    { kind: 'exception', flag: '--abort-on-uncaught-exception' },
    { kind: 'rejection', flag: '--unhandled-rejections=warn' },
  ] as const)(
    'refuses to start under $flag, which would print an unhandled $kind with its message',
    async ({ kind, flag }) => {
      const run = await crashApi(
        kind,
        cleanEnv({ PORT: String(await freePort()), NODE_OPTIONS: flag }),
      );

      expect(run.stderr + run.stdout).not.toContain(MARKER);
      expect(run.stdout).not.toContain('api listening on');
      expect(run.stderr).toContain(flag);
      expect(run).toMatchObject({ code: 1, signal: null });
    },
    15_000,
  );

  it('a start-up failure prints its name, code and frames, not its message, and exits 1', async () => {
    // The port is taken, so the API can't listen: Node's message names the address and port.
    const taken = createServer();
    await new Promise<void>((resolve) => {
      taken.listen(0, '0.0.0.0', resolve);
    });
    try {
      const address = taken.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;

      const run = await runNode([mainPath, 'api'], cleanEnv({ PORT: String(port) }));

      expect(run.stderr).toMatch(/^start-up failed: Error, code EADDRINUSE \(message withheld\)$/m);
      expect(run.stderr).toMatch(/^ {4}at .*\(node:net:\d+:\d+\)$/m);
      expect(run.stderr).not.toMatch(/address already in use|0\.0\.0\.0/);
      expect(run).toMatchObject({ code: 1, signal: null });
    } finally {
      await new Promise<void>((resolve) => {
        taken.close(() => {
          resolve();
        });
      });
    }
  }, 15_000);

  it("keeps the frames of Node's own errors, whose header carries their code", async () => {
    // Under vitest, Node's errors get another header, so this runs in plain Node.
    const run = await runNode(
      [
        '--input-type=module',
        '-e',
        `
          const { handleProcessCrashes } = await import(${JSON.stringify(crashModule)});
          handleProcessCrashes();
          setImmediate(() => Buffer.alloc(-1));
        `,
      ],
      cleanEnv({}),
    );

    expect(run.stderr).toMatch(
      /^uncaught exception: RangeError, code ERR_OUT_OF_RANGE \(message withheld\)\n {4}at Buffer\.alloc /,
    );
    expect(run).toMatchObject({ code: 1, signal: null });
  }, 15_000);

  it('exits 1 when something exits 0 while it waits for the reporter', async () => {
    // As the stop on SIGTERM would, within the wait for a reporter that never closes.
    const run = await runNode(
      [
        '--input-type=module',
        '-e',
        `
          const { handleProcessCrashes } = await import(${JSON.stringify(crashModule)});
          handleProcessCrashes().reportTo({
            enabled: true,
            report() {},
            reportCrash() {},
            close: () => new Promise(() => {}),
          });
          setImmediate(() => { throw new TypeError(${JSON.stringify(MESSAGE)}); });
          setTimeout(() => process.exit(0), 100);
        `,
      ],
      cleanEnv({}),
    );

    expect(run.stderr).toMatch(/^uncaught exception: TypeError \(message withheld\)$/m);
    expect(run).toMatchObject({ code: 1, signal: null });
  }, 15_000);

  it('the description reaches a piped stderr in full after a megabyte of earlier output', async () => {
    // On a pipe, Node writes asynchronously: an exit before the write finishes would lose the text.
    const run = await runNode(
      [
        '--input-type=module',
        '-e',
        `
          const { handleProcessCrashes } = await import(${JSON.stringify(crashModule)});
          handleProcessCrashes();
          process.stderr.write('.'.repeat(1_048_576) + '\\n');
          setImmediate(() => { throw new TypeError(${JSON.stringify(MESSAGE)}); });
        `,
      ],
      cleanEnv({}),
    );

    const lines = run.stderr.split('\n');
    expect(lines[0]).toHaveLength(1_048_576);
    expect(lines[1]).toBe('uncaught exception: TypeError (message withheld)');
    expect(lines.at(-1)).toBe('');
    expect(lines.slice(2, -1).every((line) => line.startsWith('    at '))).toBe(true);
    expect(run.stderr).not.toContain(MARKER);
    expect(run).toMatchObject({ code: 1, signal: null });
  }, 15_000);
});

// A crash prints the error's name and frames to stderr, never its message: a message can quote a
// database row, and roadmap §7 keeps personal data out of logs (ADR 0087, BE-08). It reports
// through our reporter, so with a DSN the SDK's own exit path, which prints the message, never runs.
import { dbErrorFields } from '../db/errors.ts';
import { noReporter } from './reporter.ts';
import type { CrashOrigin, ErrorReporter } from './reporter.ts';
import { frameLinesOf } from './stack.ts';

/**
 * The longest a crashed process waits for stderr and the reporter before it exits: as long as
 * the Sentry SDK's own exit path waited (its `shutdownTimeout`).
 */
export const CRASH_WAIT_MS = 2_000;

const HEADINGS: Readonly<Record<CrashOrigin, string>> = {
  uncaughtException: 'uncaught exception',
  unhandledRejection: 'unhandled rejection',
};

/**
 * A name as code gives one: an identifier of at most 64 characters. A name set from data (an
 * address, words, an id with punctuation) is withheld like the message.
 */
export const CODE_NAME = /^[A-Za-z_$][\w$]{0,63}$/;

/** A code as Node gives one, such as `ECONNREFUSED` or `ERR_INVALID_ARG_TYPE`. */
const NODE_CODE = /^[A-Z][A-Z0-9_]{0,63}$/;

/** `, sqlstate <SQLSTATE>` for a database error it is or wraps, else `, code <code>`, or none. */
function codeOf(thrown: Error): string {
  const sqlstate = dbErrorFields(thrown)?.sqlstate;
  if (sqlstate !== undefined) return `, sqlstate ${sqlstate}`;
  const code: unknown = (thrown as { code?: unknown }).code;
  return typeof code === 'string' && NODE_CODE.test(code) ? `, code ${code}` : '';
}

/**
 * `<heading>: <name>[, <code>] (message withheld)`, then the frame lines V8 wrote. Never the
 * message, a `cause`, an AggregateError's `errors` or anything of a thrown value that is not an
 * Error. It never throws.
 */
export function describeCrash(thrown: unknown, heading: string): string {
  try {
    if (!(thrown instanceof Error)) return `${heading}: a value that is not an Error (withheld)`;
    const name: unknown = thrown.name;
    const named = typeof name === 'string' && CODE_NAME.test(name) ? name : '[name withheld]';
    const shown = `${named}${codeOf(thrown)}`;
    const frames = frameLinesOf(thrown);
    return frames === ''
      ? `${heading}: ${shown} (message withheld, no frames)`
      : `${heading}: ${shown} (message withheld)${frames}`;
  } catch {
    // A getter that throws, a revoked proxy.
    return `${heading}: an error that could not be described`;
  }
}

/**
 * Node flags under which a crash prints its message: an abort skips our handler, and the `warn`
 * rejection mode prints the reason beside it. Node reads `_` as `-`, and a value after a space.
 */
const UNSAFE_NODE_FLAG =
  /(?<=^|[\s"'])--(?:abort[-_]on[-_]uncaught[-_]exception|unhandled[-_]rejections(?:=|\s+)warn)(?![-\w])/;

/** The first such flag in Node's own flags or `NODE_OPTIONS`, or `undefined`. */
export function unsafeNodeFlag(execArgv: readonly string[], nodeOptions = ''): string | undefined {
  return UNSAFE_NODE_FLAG.exec(`${execArgv.join(' ')} ${nodeOptions}`)?.[0];
}

export interface CrashOptions {
  /** Where crashes arrive: `process`, or a fake in tests. */
  readonly on: (origin: CrashOrigin, listener: (thrown: unknown) => void) => void;
  /** Writes to stderr, resolving once the text is written out. */
  readonly write: (text: string) => Promise<void>;
  readonly exit: (code: number) => void;
  /** Makes every later exit of the process exit 1, whatever code it is given. */
  readonly failLaterExits: () => void;
  /** The longest wait for stderr and the reporter before the exit. */
  readonly waitMs: number;
}

export interface CrashHandler {
  /** The reporter crashes go to from now on. Until then, none. */
  reportTo(reporter: ErrorReporter): void;
}

/** Runs `step` and settles when what it returns settles. It never rejects, whatever `step` does. */
function settled(step: () => unknown): Promise<void> {
  const ignore = (): void => undefined;
  return new Promise((resolve) => {
    resolve(step());
  }).then(ignore, ignore);
}

/**
 * On the first uncaught exception or unhandled rejection: writes `describeCrash`, reports the
 * crash, waits for stderr and the reporter (at most `waitMs`), then exits 1, as Node does, as does
 * any other exit from then on. A later crash adds nothing. A throw in any step is swallowed: one
 * escaping the listener would make Node print it, message and all, and exit 7.
 */
export function handleCrashes(options: CrashOptions): CrashHandler {
  let reporter = noReporter;
  let crashed = false;
  const crash = (thrown: unknown, origin: CrashOrigin): void => {
    if (crashed) return;
    crashed = true;
    void settled(options.failLaterExits);
    const written = settled(() => options.write(`${describeCrash(thrown, HEADINGS[origin])}\n`));
    void settled(() => {
      reporter.reportCrash(thrown, origin);
    });
    const reported = settled(() => reporter.close(options.waitMs));
    let timer: NodeJS.Timeout | undefined;
    const waited = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, options.waitMs);
    });
    void Promise.race([Promise.all([written, reported]), waited]).then(() => {
      clearTimeout(timer);
      options.exit(1);
    });
  };
  options.on('uncaughtException', (thrown) => {
    crash(thrown, 'uncaughtException');
  });
  options.on('unhandledRejection', (thrown) => {
    crash(thrown, 'unhandledRejection');
  });
  return {
    reportTo: (next) => {
      reporter = next;
    },
  };
}

/**
 * `handleCrashes` on this process. Its listeners replace Node's own crash output, and with one on
 * `unhandledRejection`, Node no longer turns a rejection into an uncaught exception.
 */
export function handleProcessCrashes(): CrashHandler {
  return handleCrashes({
    on: (origin, listener) => {
      process.on(origin, listener);
    },
    // On a pipe the write is asynchronous: its callback says it is out (or failed).
    write: (text) =>
      new Promise((resolve) => {
        process.stderr.write(text, () => {
          resolve();
        });
      }),
    exit: (code) => process.exit(code),
    // `process.exit(0)` sets `exitCode`, emits 'exit', then exits with `exitCode`.
    failLaterExits: () => {
      process.on('exit', () => {
        process.exitCode = 1;
      });
    },
    waitMs: CRASH_WAIT_MS,
  });
}

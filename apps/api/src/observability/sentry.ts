// The only file that imports Sentry, and `main.ts` loads it only when SENTRY_DSN is set (ADR 0087).
// Sentry 11 collects request headers, cookies, query strings, bodies and addresses by default and
// rewrites Hono as it loads; everything here turns that off, and the version is pinned exactly.
import * as Sentry from '@sentry/node';
import type { ErrorEvent, EventHint, NodeOptions, StackFrame } from '@sentry/node';
import type { SentrySettings } from '../env.ts';
import type { ErrorContext, ErrorReporter } from './reporter.ts';

/** What every error message becomes: a message can quote a database row (ADR 0087). */
const WITHHELD = '[withheld]';

/**
 * Every `dataCollection` key off. `Required`, so that a key a new SDK version adds fails the
 * typecheck until it is turned off here too.
 */
const COLLECT_NOTHING: Required<NonNullable<NodeOptions['dataCollection']>> = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 0,
};

/**
 * What V8 writes below an error's header: frame lines and nothing else. A message cut after its
 * stack was written leaves the rest of the old message here, so anything else means no frames.
 */
const V8_FRAME_LINES = /^(?:\n {4}at [^\n]*)*$/;

/**
 * The thrown value's frames, parsed by Sentry's own parser from the stack below the header V8
 * wrote: `String(error)`, the name and the message. The SDK parses every line of the stack but
 * the first, so each later line of a message would become a frame (ADR 0087). If the stack does
 * not begin with that exact header (the name or the message changed after the stack was written,
 * a custom `prepareStackTrace`, a thrown value that is not an Error), nothing tells which lines
 * are frames, and there are none. A frame with no line number (a native frame, or a line the
 * parser misread) is dropped as well.
 */
function framesOf(thrown: unknown): StackFrame[] {
  if (!(thrown instanceof Error)) return [];
  let stack: unknown;
  let header: string;
  try {
    stack = thrown.stack;
    header = String(thrown);
  } catch {
    // A throwing getter or `toString`: `beforeSend` itself must never throw.
    return [];
  }
  if (typeof stack !== 'string' || !stack.startsWith(header)) return [];
  const below = stack.slice(header.length);
  if (!V8_FRAME_LINES.test(below)) return [];
  return Sentry.defaultStackParser(below).filter((frame) => typeof frame.lineno === 'number');
}

/**
 * `beforeSend`: an event keeps the error's name and stack, and loses every exception's message,
 * the request, the user, the host name and `extra` (where the SDK serializes a thrown value that
 * is not an Error). The process-level handlers capture without `report`, so this is the one place.
 */
export function scrubEvent(event: ErrorEvent, hint: EventHint): ErrorEvent {
  const exceptions = event.exception?.values ?? [];
  // The SDK builds one exception from the thrown value (no integration of ours links others). If
  // there were more, nothing would tell which frames are whose, so none would have any.
  const frames = exceptions.length === 1 ? framesOf(hint.originalException) : [];
  for (const exception of exceptions) {
    exception.value = WITHHELD;
    if (frames.length > 0) exception.stacktrace = { frames };
    else delete exception.stacktrace;
  }
  delete event.request;
  delete event.user;
  delete event.server_name;
  delete event.extra;
  return event;
}

export interface SentryReporterOptions extends SentrySettings {
  readonly release: string;
  /**
   * Report uncaught exceptions and unhandled rejections. `main.ts`: true. Tests: false, so
   * Vitest keeps its own handlers.
   */
  readonly processErrors: boolean;
  /** Tests: `Sentry.createTransport` with a recorder. */
  readonly transport?: NodeOptions['transport'];
}

/** Calls `Sentry.init`: one reporter per process (a test closes each before the next). */
export function createSentryReporter(options: SentryReporterOptions): ErrorReporter {
  Sentry.init({
    dsn: options.dsn,
    environment: options.environment,
    release: options.release,
    transport: options.transport,
    // An allow-list: nothing that reads a request, and no Dedupe, which drops a repeated error.
    defaultIntegrations: false,
    integrations: options.processErrors
      ? [
          Sentry.onUncaughtExceptionIntegration(),
          // `strict` reports, then stops the process, as Node does without Sentry. The default,
          // `warn`, would keep running a process that Node would have stopped.
          Sentry.onUnhandledRejectionIntegration({ mode: 'strict' }),
        ]
      : [],
    // No module hooks rewriting Hono as it loads: our one error handler reports.
    enableRuntimeChannelInjection: false,
    // Left out, these are read from SENTRY_SPOTLIGHT (an integration posting every envelope to
    // the address it holds), SENTRY_DEBUG and SENTRY_TRACES_SAMPLE_RATE. Nothing of ours starts a
    // span; were one started, a rate of 0 keeps it from being sent whatever the environment says.
    spotlight: false,
    debug: false,
    tracesSampleRate: 0,
    // Neither SENTRY_NAME nor `os.hostname()` is read; `scrubEvent` drops `server_name` as well.
    includeServerName: false,
    // No trace headers on outgoing requests.
    tracePropagationTargets: [],
    // Otherwise the SDK adds a span-streaming integration of its own; there are no spans to send.
    traceLifecycle: 'static',
    dataCollection: COLLECT_NOTHING,
    beforeSend: scrubEvent,
  });
  return {
    enabled: true,
    report: (error, context) => {
      Sentry.captureException(error, { tags: tagsOf(context) });
    },
    close: closeWithin,
  };
}

/** The context as tags, leaving out what is not known. */
function tagsOf(context: ErrorContext): Record<string, string> {
  const tags: Record<string, string> = {};
  if (context.requestId !== undefined) tags.request_id = context.requestId;
  if (context.endpoint !== undefined) tags.endpoint = context.endpoint;
  if (context.method !== undefined) tags.method = context.method;
  return tags;
}

/**
 * `Sentry.close` can wait its timeout twice (for events in hand, then for the transport), and
 * for ever on a transport that ignores it, so the wait is capped here. A request still in flight
 * keeps its socket open, so `main.ts` exits explicitly afterwards.
 */
async function closeWithin(timeoutMs: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([Sentry.close(timeoutMs).catch(() => false), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

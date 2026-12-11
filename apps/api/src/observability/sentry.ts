// The only file that imports Sentry, and `main.ts` loads it only when SENTRY_DSN is set (ADR 0087).
// Sentry 11 collects request headers, cookies, query strings, bodies and addresses by default and
// rewrites Hono as it loads; everything here turns that off, and the version is pinned exactly.
import * as Sentry from '@sentry/node';
import type { ErrorEvent, EventHint, Exception, NodeOptions, StackFrame } from '@sentry/node';
import { dbErrorFields } from '../db/errors.ts';
import type { SentrySettings } from '../env.ts';
import type { CrashOrigin, ErrorContext, ErrorReporter } from './reporter.ts';
import { frameLinesOf } from './stack.ts';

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
 * The thrown value's frames, parsed by Sentry's own parser from the frame lines below the header
 * V8 wrote (`frameLinesOf`). The SDK parses every line of the stack but the first, so each later
 * line of a message would become a frame (ADR 0087). A frame with no line number (a native frame,
 * or a line the parser misread) is dropped as well.
 */
function framesOf(thrown: unknown): StackFrame[] {
  const lines = frameLinesOf(thrown);
  if (lines === '') return [];
  return Sentry.defaultStackParser(lines).filter((frame) => typeof frame.lineno === 'number');
}

/**
 * The tags `report` sets (`tagsOf`): where the error happened and, for a database error, its
 * SQLSTATE, constraint and table (ADR 0099), and nothing else of it.
 */
const OUR_TAGS: ReadonlySet<string> = new Set([
  'request_id',
  'endpoint',
  'method',
  'sqlstate',
  'constraint',
  'table',
]);

/** `fields` without those that are undefined, so that a field left out is absent. */
function present<T extends object>(fields: T): T {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as T;
}

/** An exception's name and the kind of its mechanism, with `frames`; its message withheld. */
function scrubException(exception: Exception, frames: StackFrame[]): Exception {
  const { mechanism } = exception;
  return present({
    type: exception.type,
    value: WITHHELD,
    mechanism:
      mechanism &&
      present({ type: mechanism.type, handled: mechanism.handled, synthetic: mechanism.synthetic }),
    stacktrace: frames.length > 0 ? { frames } : undefined,
  });
}

/**
 * `beforeSend`: the event is rebuilt from an allow-list. It keeps what says which build failed,
 * where and when (the ids, the time, the release, the environment, the SDK, the runtime's name and
 * version, and our tags) and each exception's name and frames, with its message withheld.
 * Everything else is dropped: the request, the user, the host name, `extra` (where the SDK
 * serializes a thrown value that is not an Error), breadcrumbs, other tags and contexts, the
 * fingerprint, a message, the modules. `reportCrash` captures without `report`, so this is the
 * one place (ADR 0087).
 */
export function scrubEvent(event: ErrorEvent, hint: EventHint): ErrorEvent {
  const exceptions = event.exception?.values ?? [];
  // The SDK builds one exception from the thrown value (no integration of ours links others). If
  // there were more, nothing would tell which frames are whose, so none would have any.
  const frames = exceptions.length === 1 ? framesOf(hint.originalException) : [];
  const tags = Object.entries(event.tags ?? {}).filter(
    ([name, value]) => OUR_TAGS.has(name) && typeof value === 'string',
  );
  const runtime = event.contexts?.runtime;
  return present({
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    release: event.release,
    environment: event.environment,
    sdk: event.sdk,
    exception: event.exception && {
      values: exceptions.map((exception) => scrubException(exception, frames)),
    },
    tags: tags.length > 0 ? Object.fromEntries(tags) : undefined,
    // The Node version: nothing about the host.
    contexts:
      typeof runtime?.name === 'string' && typeof runtime.version === 'string'
        ? { runtime: { name: runtime.name, version: runtime.version } }
        : undefined,
  });
}

export interface SentryReporterOptions extends SentrySettings {
  readonly release: string;
  /** Tests: `Sentry.createTransport` with a recorder. */
  readonly transport?: NodeOptions['transport'];
}

/** The mechanism the SDK's own process integrations gave each kind of crash. */
const CRASH_MECHANISMS: Readonly<Record<CrashOrigin, string>> = {
  uncaughtException: 'auto.node.onuncaughtexception',
  unhandledRejection: 'auto.node.onunhandledrejection',
};

/** Calls `Sentry.init`: one reporter per process (a test closes each before the next). */
export function createSentryReporter(options: SentryReporterOptions): ErrorReporter {
  Sentry.init({
    dsn: options.dsn,
    environment: options.environment,
    release: options.release,
    transport: options.transport,
    // None: nothing that reads a request, and no Dedupe, which drops a repeated error. Nor the
    // two process integrations: their exit path prints the error, message and all, with
    // `console.error`. Our crash handler reports through `reportCrash` instead (BE-08).
    defaultIntegrations: false,
    integrations: [],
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
      Sentry.captureException(error, { tags: tagsOf(context, error) });
    },
    // The hint the SDK's own integrations passed, so the event is the one they sent.
    reportCrash: (thrown, origin) => {
      Sentry.captureException(thrown, {
        originalException: thrown,
        captureContext: { level: 'fatal' },
        mechanism: { handled: false, type: CRASH_MECHANISMS[origin] },
      });
    },
    close: closeWithin,
  };
}

/** The context, and a database error's fields that ADR 0099 allows, as tags; unknowns left out. */
function tagsOf(context: ErrorContext, error: unknown): Record<string, string> {
  const database = dbErrorFields(error);
  const tags = {
    request_id: context.requestId,
    endpoint: context.endpoint,
    method: context.method,
    sqlstate: database?.sqlstate,
    constraint: database?.constraint,
    table: database?.table,
  };
  return Object.fromEntries(
    Object.entries(tags).filter((tag): tag is [string, string] => tag[1] !== undefined),
  );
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

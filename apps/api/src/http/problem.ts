// Every error leaves as an RFC 9457 problem with a stable code and the request id (spec §19.2,
// ADR 0064), from one handler. An unexpected error is reported, and the request's log line names
// it; its message never reaches the caller or the log, because it can quote a row (roadmap §7).
import { errorCatalog, headerNames, problemContentType, problemOf } from '@repo/contracts';
import type { ErrorCode, Problem } from '@repo/contracts';
import type { Context, ErrorHandler, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ApiEnv } from '../app.ts';
import { databaseTimeoutOf } from '../db/errors.ts';
import type { ErrorReporter } from '../observability/reporter.ts';

export type ProblemExtras = Pick<Problem, 'detail' | 'issues' | 'retryAfterSeconds'>;

/** An answer the API gives on purpose: thrown anywhere in a request, it becomes that problem. */
export class ApiError extends Error {
  override name = 'ApiError';
  readonly code: ErrorCode;
  readonly extras: ProblemExtras;

  constructor(code: ErrorCode, extras: ProblemExtras = {}, options?: ErrorOptions) {
    super(code, options);
    this.code = code;
    this.extras = extras;
  }
}

export function problemResponse(
  c: Context<ApiEnv>,
  code: ErrorCode,
  extras: ProblemExtras = {},
): Response {
  const { status } = errorCatalog[code];
  const problem = problemOf(code, {
    ...extras,
    // A 5xx never carries `detail`: the error itself goes to the reporter (ADR 0087).
    detail: status < 500 ? extras.detail : undefined,
    requestId: c.get('requestId'),
  });
  const headers: Record<string, string> = {
    'Content-Type': problemContentType,
    'Cache-Control': 'no-store',
  };
  if (extras.retryAfterSeconds !== undefined) {
    headers[headerNames.retryAfter] = String(extras.retryAfterSeconds);
  }
  // RFC 9110 §15.5.2 requires the challenge; BE-03 confirms the scheme (ADR 0024).
  if (status === 401) headers['WWW-Authenticate'] = 'Bearer';
  return c.body(JSON.stringify(problem), status, headers);
}

/** The statuses Hono's own `HTTPException` can carry that have a code of their own. */
const codeOfStatus: Readonly<Partial<Record<number, ErrorCode>>> = {
  400: 'invalid_request',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  413: 'payload_too_large',
};

/** Long enough for a lock or a burst to pass. */
const SLOW_DATABASE_RETRY_SECONDS = 5;

/** The problem an error answers with on purpose, or `undefined` when the error is unexpected. */
function deliberateProblem(
  error: Error,
): { readonly code: ErrorCode; readonly extras: ProblemExtras } | undefined {
  if (error instanceof ApiError) return { code: error.code, extras: error.extras };
  if (databaseTimeoutOf(error) !== undefined) {
    return {
      code: 'service_unavailable',
      extras: { retryAfterSeconds: SLOW_DATABASE_RETRY_SECONDS },
    };
  }
  const code = error instanceof HTTPException ? codeOfStatus[error.status] : undefined;
  return code === undefined ? undefined : { code, extras: {} };
}

/** Not an `ApiError`, a database timeout or an `HTTPException` whose status has a code: a fault. */
export function isUnexpected(error: Error): boolean {
  return deliberateProblem(error) === undefined;
}

/**
 * What a thrown value that is not an `Error` becomes. It says nothing of the value, which could
 * quote a row (roadmap §7).
 */
export class NonErrorThrown extends Error {
  override name = 'NonErrorThrown';

  constructor() {
    super('A value that is not an Error was thrown.');
  }
}

/**
 * Hono hands `onError` only an `Error`; anything else thrown in a route, the unmatched handler
 * included, would leave as a bare 500 with no problem, request id, log line or report. Mounted
 * inside `requestLog`, so each such throw becomes a `NonErrorThrown`, which leaves the value behind.
 */
export const normaliseThrows: MiddlewareHandler<ApiEnv> = async (_c, next) => {
  try {
    await next();
  } catch (thrown) {
    throw thrown instanceof Error ? thrown : new NonErrorThrown();
  }
};

/** Writes no log line: the request's one line, from `requestLog`, names an unexpected error. */
export function handleError(deps: { reporter: ErrorReporter }): ErrorHandler<ApiEnv> {
  return (error, c) => {
    const problem = deliberateProblem(error);
    if (problem !== undefined) return problemResponse(c, problem.code, problem.extras);

    try {
      deps.reporter.report(error, {
        requestId: c.get('requestId'),
        endpoint: c.get('endpoint'),
        method: c.req.method,
      });
    } catch {
      // A reporter's fault must not cost the caller the problem and its request id (ADR 0064).
      // The request's log line still names the error.
    }
    return problemResponse(c, 'internal_error');
  };
}

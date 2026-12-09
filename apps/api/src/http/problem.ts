// Every error leaves as an RFC 9457 problem with a stable code and the request id (spec §19.2,
// ADR 0064), from one handler. An unexpected error is reported and logged by its name; its
// message never reaches the caller or the log, because it can quote a row (roadmap §7).
import { errorCatalog, problemContentType, problemOf } from '@repo/contracts';
import type { ErrorCode, Problem } from '@repo/contracts';
import type { Context, ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ApiEnv } from '../app.ts';
import type { Logger } from '../observability/log.ts';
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
    headers['Retry-After'] = String(extras.retryAfterSeconds);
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

export function handleError(deps: {
  reporter: ErrorReporter;
  logger: Logger;
}): ErrorHandler<ApiEnv> {
  return (error, c) => {
    if (error instanceof ApiError) return problemResponse(c, error.code, error.extras);
    const code = error instanceof HTTPException ? codeOfStatus[error.status] : undefined;
    if (code !== undefined) return problemResponse(c, code);

    const requestId = c.get('requestId');
    const endpoint = c.get('endpoint');
    deps.logger.error('unexpected error', { requestId, endpoint, error: error.name });
    deps.reporter.report(error, { requestId, endpoint, method: c.req.method });
    return problemResponse(c, 'internal_error');
  };
}

export const handleNotFound: NotFoundHandler<ApiEnv> = (c) => problemResponse(c, 'not_found');

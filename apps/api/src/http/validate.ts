// A request is read with its endpoint's own schemas (ADR 0023, 0085). What a client sends is a
// strict object, so a field the contract doesn't know is refused. A refusal says where and why,
// never a value that was sent: zod's messages name the expected shape, except the one for an
// unknown key, which quotes it and is replaced here. Where is `issues[].path`, which echoes a key
// the caller chose for an unknown field or a repeated query parameter: each path is cut to 32
// segments of 200 characters, and a refusal lists at most 100 issues.
import { headerNames, idempotencyKeySchema } from '@repo/contracts';
import type { BodyOf, Endpoint, ParamsOf, Problem, QueryOf } from '@repo/contracts';
import type * as z from 'zod';
import { ApiError } from './problem.ts';

type Issue = NonNullable<Problem['issues']>[number];

// `problemSchema`'s own bounds, so a refusal always parses.
const MAX_ISSUES = 100;
const MAX_MESSAGE_LENGTH = 500;
const MAX_PATH_SEGMENTS = 32;
const MAX_SEGMENT_LENGTH = 200;

const UNKNOWN_FIELD = 'This field is not part of the contract.';

function issue(path: readonly PropertyKey[], message: string): Issue {
  return {
    path: path
      .slice(0, MAX_PATH_SEGMENTS)
      .map((segment) =>
        typeof segment === 'number' && Number.isSafeInteger(segment)
          ? segment
          : String(segment).slice(0, MAX_SEGMENT_LENGTH),
      ),
    message: message.slice(0, MAX_MESSAGE_LENGTH),
  };
}

/** zod's issues as a problem's: an unknown key becomes its own issue, under our own message. */
export function issuesOf(error: z.ZodError): Issue[] {
  const issues = error.issues.flatMap((zodIssue) =>
    zodIssue.code === 'unrecognized_keys'
      ? zodIssue.keys.map((key) => issue([...zodIssue.path, key], UNKNOWN_FIELD))
      : [issue(zodIssue.path, zodIssue.message)],
  );
  return issues.slice(0, MAX_ISSUES);
}

function parsed(schema: z.ZodType, value: unknown, detail: string): unknown {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError('invalid_request', { detail, issues: issuesOf(result.error) });
  }
  return result.data;
}

export function readParams<E extends Endpoint>(
  endpoint: E,
  raw: Readonly<Record<string, string>>,
): ParamsOf<E> {
  if (endpoint.params === null) return undefined as ParamsOf<E>;
  return parsed(
    endpoint.params,
    raw,
    'The path parameters did not match the contract.',
  ) as ParamsOf<E>;
}

const QUERY_DETAIL = 'The query string did not match the contract.';

/**
 * A key given twice is refused rather than read one way here and another way elsewhere. An
 * endpoint with no query ignores a query string, because tools and proxies add them (ADR 0085).
 */
export function readQuery<E extends Endpoint>(endpoint: E, url: URL): QueryOf<E> {
  if (endpoint.query === null) return undefined as QueryOf<E>;
  const entries = [...url.searchParams];
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const [key] of entries) {
    if (seen.has(key)) repeated.add(key);
    seen.add(key);
  }
  if (repeated.size > 0) {
    throw new ApiError('invalid_request', {
      detail: QUERY_DETAIL,
      issues: [...repeated]
        .slice(0, MAX_ISSUES)
        .map((key) => issue([key], 'This parameter is given more than once.')),
    });
  }
  // `fromEntries` defines each key as its own property, so `__proto__` is only a key.
  return parsed(endpoint.query, Object.fromEntries(entries), QUERY_DETAIL) as QueryOf<E>;
}

/**
 * The request's target as a URL, parsed once. @hono/node-server passes a target on unparsed when
 * its Host is made of letters, digits, dots and hyphens, and the URL parser can still refuse it,
 * as it refuses `256.1.1.1` or `09`: a Host that isn't valid makes a bad request (RFC 9112 §3.2),
 * not a fault.
 */
export function readTarget(target: string): URL {
  const url = URL.parse(target);
  if (url === null) throw invalidTarget();
  return url;
}

/** The refusal of a request target that, with its Host, is not a valid URL. */
export function invalidTarget(): ApiError {
  return new ApiError('invalid_request', {
    detail: 'The request target, with its Host, is not a valid URL.',
  });
}

/**
 * A target URI never carries a user name or password (RFC 9110 §4.2.4), and this API reads
 * neither: one that does is refused rather than read without them.
 */
export function checkTarget(url: URL): void {
  if (url.username !== '' || url.password !== '') {
    throw new ApiError('invalid_request', {
      detail: 'The request target must not carry a user name or password.',
    });
  }
}

/** The key, where the endpoint requires one (spec §19.2). Storing and replaying it is BE-06's. */
export function readIdempotencyKey(endpoint: Endpoint, headers: Headers): string | undefined {
  if (!endpoint.idempotencyKey) return undefined;
  const key = headers.get(headerNames.idempotencyKey);
  if (key === null) throw new ApiError('idempotency_key_required');
  if (!idempotencyKeySchema.safeParse(key).success) {
    throw new ApiError('invalid_request', {
      detail:
        'The Idempotency-Key header must be 16 to 64 letters, digits, hyphens or underscores.',
    });
  }
  return key;
}

/**
 * Whether every coding a `Content-Encoding` lists is `identity`, which leaves a body as sent. An
 * empty element is no coding at all (RFC 9110 §5.6.1), and so is an empty field.
 */
function isIdentity(contentEncoding: string): boolean {
  return contentEncoding
    .split(',')
    .map((coding) => coding.trim().toLowerCase())
    .every((coding) => coding === '' || coding === 'identity');
}

/**
 * Refuses a body before a byte of it is read: one whose `Content-Length` is over the cap, and one
 * in an encoding the API doesn't decode, which read as it is would only fail as bad JSON.
 */
export function checkBodyHeaders(headers: Headers, maxBytes: number): void {
  const declared = headers.get('Content-Length');
  if (declared !== null && Number(declared) > maxBytes) throw new ApiError('payload_too_large');
  const encoding = headers.get('Content-Encoding');
  if (encoding !== null && !isIdentity(encoding)) {
    throw new ApiError('invalid_request', {
      detail: 'The request body must be sent with no Content-Encoding other than identity.',
    });
  }
}

function mediaTypeOf(contentType: string | null): string | undefined {
  return contentType?.split(';', 1)[0]?.trim().toLowerCase();
}

async function nextChunk(reader: ReadableStreamDefaultReader<Uint8Array>) {
  try {
    return await reader.read();
  } catch {
    // The client went away mid-body, or its stream failed: a bad request, not a fault of ours.
    throw new ApiError('invalid_request', { detail: 'The request body could not be read.' });
  }
}

/**
 * Reads the body through a counter that stops at the cap, so a body with no `Content-Length`
 * is cut off there rather than buffered whole (ADR 0085). Nothing past the cap is read here.
 */
async function readBytes(request: Request, maxBytes: number): Promise<Uint8Array> {
  if (request.body === null) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const chunk = await nextChunk(reader);
    if (chunk.done) return Buffer.concat(chunks, size);
    size += chunk.value.byteLength;
    if (size > maxBytes) {
      void reader.cancel().catch(() => undefined);
      throw new ApiError('payload_too_large');
    }
    chunks.push(chunk.value);
  }
}

export async function readBody<E extends Endpoint>(
  endpoint: E,
  request: Request,
  maxBytes: number,
): Promise<BodyOf<E>> {
  if (endpoint.body === null) return undefined as BodyOf<E>;
  if (mediaTypeOf(request.headers.get('Content-Type')) !== 'application/json') {
    throw new ApiError('invalid_request', {
      detail: 'The request body must be JSON, sent as application/json.',
    });
  }
  const bytes = await readBytes(request, maxBytes);
  if (bytes.byteLength === 0) {
    throw new ApiError('invalid_request', { detail: 'The request body is empty.' });
  }
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new ApiError('invalid_request', { detail: 'The request body is not valid JSON.' });
  }
  return parsed(endpoint.body, value, 'The request body did not match the contract.') as BodyOf<E>;
}

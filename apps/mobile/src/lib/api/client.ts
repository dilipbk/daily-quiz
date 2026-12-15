import {
  problemSchema,
  type BodyOf,
  type Endpoint,
  type ParamsOf,
  type QueryOf,
  type ResponseOf,
} from '@repo/contracts';
import type * as z from 'zod';

import { reportError } from '../reporter';
import { ApiError, type Answered } from './api-error';
import type { Transport, TransportRequest } from './http-transport';

const defaultTimeoutMs = 10_000;

type Part<Name extends string, Value> = Value extends undefined
  ? unknown
  : Readonly<Record<Name, Value>>;

/** What an endpoint takes: only the parts it has. */
export type InputOf<E extends Endpoint> = Part<'params', ParamsOf<E>> &
  Part<'query', QueryOf<E>> &
  Part<'body', BodyOf<E>>;

interface CallOptions {
  readonly signal?: AbortSignal | undefined;
  readonly timeoutMs?: number;
}

type Sent = Omit<TransportRequest, 'endpoint' | 'signal'>;

/**
 * The API client (ADR 0041): it sends each request once and parses the answer with the endpoint's
 * schema. Retries belong to TanStack Query (ADR 0122).
 */
export function createClient({ transport }: { transport: Transport }) {
  /** `undefined` is a 304. */
  async function send(
    endpoint: Endpoint,
    request: Sent,
    { signal, timeoutMs = defaultTimeoutMs }: CallOptions,
    schema: z.ZodType | null = endpoint.success.body,
  ) {
    const failed = (code: string, answered?: Answered, detail = '') =>
      new ApiError(code, `${endpoint.id}: ${code}${detail}`, answered);

    if (signal?.aborted) throw failed('aborted');
    const controller = new AbortController();
    const abort = () => {
      controller.abort();
    };
    const timer = setTimeout(abort, timeoutMs);
    signal?.addEventListener('abort', abort);
    const answer = await transport({ ...request, endpoint, signal: controller.signal })
      .catch(() => {
        if (signal?.aborted) throw failed('aborted');
        throw failed(controller.signal.aborted ? 'timeout' : 'network_error');
      })
      .finally(() => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
      });

    const { status, body, etag } = answer;
    if (status === 304 && request.ifNoneMatch !== undefined) return undefined;
    if (status < 200 || status > 299) {
      const problem = problemSchema.safeParse(body).data;
      // A proxy in front of the API answers without a problem.
      const code = problem?.code ?? (status === 429 ? 'rate_limited' : 'invalid_response');
      throw failed(code, {
        status,
        retryAfterSeconds: problem?.retryAfterSeconds ?? answer.retryAfterSeconds,
        requestId: problem?.requestId,
      });
    }
    if (schema === null) return { body: undefined, etag };
    const parsed = schema.safeParse(body);
    if (parsed.success) return { body: parsed.data, etag };
    const paths = parsed.error.issues.map(({ path }) => path.join('.')).join(', ');
    const error = failed('invalid_response', { status }, ` at ${paths}`);
    // No JSON at all is a captive portal's page, not the API's mistake.
    if (body !== undefined) reportError(error);
    throw error;
  }

  return {
    async call<E extends Endpoint>(
      endpoint: E,
      input: InputOf<E>,
      { idempotencyKey, ...options }: CallOptions & { readonly idempotencyKey?: string } = {},
    ): Promise<ResponseOf<E>> {
      if (endpoint.idempotencyKey && idempotencyKey === undefined) {
        const code = 'idempotency_key_required';
        throw new ApiError(code, `${endpoint.id}: ${code}`);
      }
      const answer = await send(endpoint, { ...(input as Sent), idempotencyKey }, options);
      return answer?.body as ResponseOf<E>;
    },

    /** The body and its ETag, or `undefined` when `etag` still matches. `schema` replaces the endpoint's. */
    async callIfChanged<E extends Endpoint, T = ResponseOf<E>>(
      endpoint: E,
      etag: string | undefined,
      { schema, ...options }: CallOptions & { readonly schema?: z.ZodType<T> } = {},
    ): Promise<{ body: T; etag: string | undefined } | undefined> {
      const answer = await send(endpoint, { ifNoneMatch: etag }, options, schema);
      return answer as { body: T; etag: string | undefined } | undefined;
    },
  };
}

import {
  endpoints,
  problemSchema,
  type BodyOf,
  type Endpoint,
  type GuestResponse,
  type ParamsOf,
  type QueryOf,
  type ResponseOf,
} from '@repo/contracts';
import type * as z from 'zod';

import { reportError } from '../reporter';
import { ApiError, type Answered } from './api-error';
import { createAuthSession, type SecretStore } from './credentials';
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

export interface ClientConfig {
  readonly transport: Transport;
  /** Without one, as on the web, only public endpoints can be called. */
  readonly secrets?: SecretStore | undefined;
  readonly onPlayer?: (playerId: string) => void;
}

type Sent = Omit<TransportRequest, 'endpoint' | 'signal'>;

/**
 * The API client (ADR 0041): it sends each request once and parses the answer with the endpoint's
 * schema. Retries belong to TanStack Query (ADR 0122).
 */
export function createClient({ transport, secrets, onPlayer }: ClientConfig) {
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

  const authSession =
    secrets &&
    createAuthSession(
      secrets,
      async (body) => {
        const answer = await send(endpoints.authGuest, { body }, {});
        return answer?.body as GuestResponse;
      },
      onPlayer,
    );

  function requireAuthSession() {
    if (!authSession) throw new ApiError('unauthenticated', 'unauthenticated');
    return authSession;
  }

  /** `send`, with the auth session a player endpoint needs. A refused token is renewed once. */
  async function request(
    endpoint: Endpoint,
    sent: Sent,
    options: CallOptions,
    schema?: z.ZodType,
  ): ReturnType<typeof send> {
    if (endpoint.idempotencyKey && sent.idempotencyKey === undefined) {
      const code = 'idempotency_key_required';
      throw new ApiError(code, `${endpoint.id}: ${code}`);
    }
    // `send` refuses an aborted call: no guest is made for one.
    if (endpoint.access !== 'player' || options.signal?.aborted) {
      return send(endpoint, sent, options, schema);
    }

    const session = requireAuthSession();
    for (let renewed = false; ; renewed = true) {
      const { token } = await session.get();
      try {
        return await send(endpoint, { ...sent, token }, options, schema);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'unauthenticated') throw error;
        session.refuse(token);
        if (renewed) throw error;
      }
    }
  }

  return {
    /** The guest this device plays as, made at the first call (ONB-02). */
    async ensureGuest(): Promise<{ playerId: string }> {
      const { playerId } = await requireAuthSession().get();
      return { playerId };
    },

    /** The next call renews the session of the same guest, or with `guest` makes a new one. */
    async forget(what: { guest: boolean }): Promise<void> {
      await requireAuthSession().forget(what);
    },

    async call<E extends Endpoint>(
      endpoint: E,
      input: InputOf<E>,
      { idempotencyKey, ...options }: CallOptions & { readonly idempotencyKey?: string } = {},
    ): Promise<ResponseOf<E>> {
      const answer = await request(endpoint, { ...(input as Sent), idempotencyKey }, options);
      return answer?.body as ResponseOf<E>;
    },

    /** The body and its ETag, or `undefined` when `etag` still matches. `schema` replaces the endpoint's. */
    async callIfChanged<E extends Endpoint, T = ResponseOf<E>>(
      endpoint: E,
      input: InputOf<E>,
      etag: string | undefined,
      { schema, ...options }: CallOptions & { readonly schema?: z.ZodType<T> } = {},
    ): Promise<{ body: T; etag: string | undefined } | undefined> {
      const sent = { ...(input as Sent), ifNoneMatch: etag };
      const answer = await request(endpoint, sent, options, schema);
      return answer as { body: T; etag: string | undefined } | undefined;
    },
  };
}

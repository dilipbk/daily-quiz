import { headerNames, type Endpoint } from '@repo/contracts';

type Values = Readonly<Record<string, string | number | undefined>>;

export interface TransportRequest {
  readonly endpoint: Endpoint;
  readonly params?: Values | undefined;
  readonly query?: Values | undefined;
  readonly body?: unknown;
  /** The auth session's bearer token. */
  readonly token?: string | undefined;
  readonly idempotencyKey?: string | undefined;
  readonly ifNoneMatch?: string | undefined;
  readonly signal: AbortSignal;
}

export interface TransportAnswer {
  readonly status: number;
  /** The parsed JSON, or `undefined` when the answer held none. */
  readonly body?: unknown;
  readonly etag?: string | undefined;
  readonly retryAfterSeconds?: number | undefined;
}

/** How a request reaches a server. It rejects when none answers, or when `signal` aborts. */
export type Transport = (request: TransportRequest) => Promise<TransportAnswer>;

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export type Send = (url: string, init: RequestInit) => Promise<Response>;

/** The global `fetch` is looked up at each call, so a test can replace the global one. */
export function httpTransport(
  baseUrl: string,
  send: Send = (url, init) => fetch(url, init),
): Transport {
  return async ({ endpoint, params, query, body, token, idempotencyKey, ifNoneMatch, signal }) => {
    const path = endpoint.path.replace(/:([A-Za-z][A-Za-z0-9]*)/g, (_, name: string) =>
      encodeURIComponent(String(params?.[name])),
    );
    const search = Object.entries(query ?? {})
      .flatMap(([name, value]) =>
        value === undefined ? [] : `${name}=${encodeURIComponent(String(value))}`,
      )
      .join('&');
    const response = await send(`${baseUrl}${path}${search && `?${search}`}`, {
      method: endpoint.method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token !== undefined && { Authorization: `Bearer ${token}` }),
        ...(idempotencyKey !== undefined && { [headerNames.idempotencyKey]: idempotencyKey }),
        ...(ifNoneMatch !== undefined && { [headerNames.ifNoneMatch]: ifNoneMatch }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      // A 307 would carry the device secret to wherever it points.
      redirect: 'error',
      signal,
    });
    const seconds = Number(response.headers.get(headerNames.retryAfter) ?? Number.NaN);
    return {
      status: response.status,
      body: parseJson(await response.text()),
      etag: response.headers.get(headerNames.etag) ?? undefined,
      retryAfterSeconds: Number.isNaN(seconds) ? undefined : seconds,
    };
  };
}

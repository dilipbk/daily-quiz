import { problemSchema } from '@repo/contracts';
import type { BodyOf, Endpoint, ResponseOf } from '@repo/contracts';

/** A refusal from the API: its problem's status, code and detail. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, detail: string) {
    super(detail);
    this.status = status;
    this.code = code;
  }
}

interface Input<E extends Endpoint> {
  params?: Record<string, string | number>;
  query?: Record<string, string | number | undefined>;
  body?: BodyOf<E>;
}

/**
 * Calls an endpoint of the registry and parses the answer with its schema (ADR 0112). The staff
 * session is a cookie this page cannot read; the browser sends it, same-origin only.
 */
export async function call<E extends Endpoint>(
  endpoint: E,
  { params = {}, query = {}, body }: Input<E> = {},
): Promise<ResponseOf<E>> {
  const path = endpoint.path.replace(/:([A-Za-z][A-Za-z0-9]*)/g, (_, name: string) =>
    encodeURIComponent(String(params[name])),
  );
  const search = new URLSearchParams(
    Object.entries(query).flatMap(([name, value]) =>
      value === undefined ? [] : [[name, String(value)]],
    ),
  ).toString();
  const response = await fetch(search === '' ? path : `${path}?${search}`, {
    method: endpoint.method,
    credentials: 'same-origin',
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    const problem = problemSchema.safeParse(await response.json().catch(() => null)).data;
    throw new ApiError(
      response.status,
      problem?.code ?? 'unknown',
      problem?.detail ?? problem?.title ?? response.statusText,
    );
  }
  const schema = endpoint.success.body;
  return (schema === null ? undefined : schema.parse(await response.json())) as ResponseOf<E>;
}

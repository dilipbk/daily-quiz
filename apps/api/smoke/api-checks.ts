// BE-01's done-when as three checks over real HTTP (D1): "On staging, `GET /config` parses with
// `contracts`, answers 304 to a matching ETag, and answers 429 with `Retry-After` over the limit."
// `tests/http.test.ts` runs them on a local socket, `smoke.ts` against the image, and `probe.ts`
// against any base URL: staging's once FND-07b makes one.
import { isDeepStrictEqual } from 'node:util';
import { configSchema, headerNames, problemSchema } from '@repo/contracts';
import { jsonOf } from './helpers.ts';

export interface ProbeLine {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

/** Requests sent at once while the last check looks for the limit. */
const BATCH = 20;
/**
 * The most requests that check sends by default. The address limit is 300 a minute in windows
 * aligned to the clock (ADR 0086), so a window that ends during the probe takes up to 299 of its
 * requests with it, and the 429 still comes by the 600th.
 */
const MAX_REQUESTS = 700;
const TIMEOUT_MS = 10_000;

interface Answer {
  readonly status: number;
  readonly headers: Headers;
  readonly text: string;
}

type Outcome = Omit<ProbeLine, 'name'>;

async function get(url: URL, headers: Record<string, string> = {}): Promise<Answer> {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return { status: response.status, headers: response.headers, text: await response.text() };
}

/** A request that throws fails its line, with the error's message and its cause's. */
async function line(name: string, check: () => Promise<Outcome>): Promise<ProbeLine> {
  try {
    return { name, ...(await check()) };
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : undefined;
    const message = error instanceof Error ? error.message : String(error);
    return {
      name,
      ok: false,
      detail: cause === undefined ? message : `${message}: ${cause.message}`,
    };
  }
}

function parses(answer: Answer): Outcome {
  if (answer.status !== 200) return { ok: false, detail: `${String(answer.status)}, not 200` };
  const body = jsonOf(answer.text);
  const parsed = configSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      detail: `200, refused by configSchema at ${issue?.path.join('.') ?? '?'}: ${issue?.message ?? ''}`,
    };
  }
  // A schema that dropped or rewrote a field would still parse: the body must be what it gives.
  if (!isDeepStrictEqual(parsed.data, body)) {
    return {
      ok: false,
      detail: '200, but configSchema changes it: it holds more than the contract',
    };
  }
  const etag = answer.headers.get(headerNames.etag) ?? 'none';
  return { ok: true, detail: `200, version ${parsed.data.version}, ETag ${etag}` };
}

async function notModified(url: URL, first: Answer): Promise<Outcome> {
  const etag = first.headers.get(headerNames.etag);
  if (etag === null) return { ok: false, detail: `the ${String(first.status)} carried no ETag` };
  const answer = await get(url, { [headerNames.ifNoneMatch]: etag });
  if (answer.status !== 304) {
    return { ok: false, detail: `${String(answer.status)} to If-None-Match: ${etag}` };
  }
  if (answer.text !== '') {
    return { ok: false, detail: `304 with a body of ${String(answer.text.length)} characters` };
  }
  return { ok: true, detail: `304, no body, to If-None-Match: ${etag}` };
}

function refusal(answer: Answer, sent: number): Outcome {
  const within = `429 within ${String(sent)} requests`;
  const retryAfter = answer.headers.get(headerNames.retryAfter);
  // Whole seconds, at least 1: a client told to wait no time at all would retry at once.
  if (retryAfter === null || !/^[1-9]\d*$/.test(retryAfter)) {
    return { ok: false, detail: `${within}, Retry-After ${retryAfter ?? 'missing'}` };
  }
  const problem = problemSchema.safeParse(jsonOf(answer.text));
  if (!problem.success || problem.data.code !== 'rate_limited') {
    const code = problem.success ? problem.data.code : 'a body problemSchema refuses';
    return { ok: false, detail: `${within}, Retry-After ${retryAfter} s, ${code}` };
  }
  const { retryAfterSeconds } = problem.data;
  if (retryAfterSeconds !== Number(retryAfter)) {
    return {
      ok: false,
      detail: `${within}, Retry-After ${retryAfter} s, but the body's retryAfterSeconds is ${String(retryAfterSeconds ?? 'missing')}`,
    };
  }
  return { ok: true, detail: `${within}, Retry-After ${retryAfter} s, rate_limited` };
}

/** Sends batches of requests until one answers 429, or `maxRequests` have been sent. */
async function limited(url: URL, maxRequests: number): Promise<Outcome> {
  const statuses = new Map<number, number>();
  let sent = 0;
  while (sent < maxRequests) {
    const size = Math.min(BATCH, maxRequests - sent);
    const answers = await Promise.all(Array.from({ length: size }, () => get(url)));
    sent += size;
    for (const answer of answers) {
      statuses.set(answer.status, (statuses.get(answer.status) ?? 0) + 1);
    }
    const refused = answers.find((answer) => answer.status === 429);
    if (refused !== undefined) return refusal(refused, sent);
  }
  const counts = [...statuses].map(([status, count]) => `${String(count)} × ${String(status)}`);
  return { ok: false, detail: `no 429 in ${String(sent)} requests: ${counts.join(', ')}` };
}

/**
 * The done-when's three checks against the API at `baseUrl`, one line each, in its order. The
 * last spends the limit of the address it runs from, sending up to `maxRequests` requests.
 */
export async function probeConfig(
  baseUrl: string,
  { maxRequests = MAX_REQUESTS }: { readonly maxRequests?: number } = {},
): Promise<ProbeLine[]> {
  const url = new URL('/config', baseUrl);
  const first = get(url);
  return [
    await line('GET /config parses with contracts', async () => parses(await first)),
    await line('GET /config answers 304 to a matching ETag', async () =>
      notModified(url, await first),
    ),
    await line('GET /config answers 429 with Retry-After over the limit', () =>
      limited(url, maxRequests),
    ),
  ];
}

/** A line as the probe and the smoke print it. */
export function probeLineText(probeLine: ProbeLine): string {
  return `${probeLine.ok ? '✓' : '✗'} ${probeLine.name}: ${probeLine.detail}`;
}

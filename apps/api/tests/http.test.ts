import { afterEach, describe, expect, it } from 'vitest';
import { probeConfig } from '../smoke/api-checks.ts';
import type { ProbeLine } from '../smoke/api-checks.ts';
import { createApp } from '../src/app.ts';
import type { AppOptions } from '../src/app.ts';
import { createMemoryStore } from '../src/rate-limit/store.ts';
import type { RateLimitStore } from '../src/rate-limit/store.ts';
import { startServer } from '../src/server.ts';
import type { Fetch, RunningServer } from '../src/server.ts';
import { NOW } from './support.ts';

// BE-01's done-when over real HTTP: "On staging, `GET /config` parses with `contracts`, answers
// 304 to a matching ETag, and answers 429 with `Retry-After` over the limit." The same probe runs
// here on a local socket, in the smoke against the image, and later against staging (D1).

const PARSES = 'GET /config parses with contracts';
const NOT_MODIFIED = 'GET /config answers 304 to a matching ETag';
const LIMITED = 'GET /config answers 429 with Retry-After over the limit';
const ADDRESS_MAX = 300;

const running: RunningServer[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((server) => server.stop(0)));
});

/** The real app, as `main.ts` builds it, on a fixed clock: no window ends during a test. */
function realApp(options: Partial<AppOptions> = {}) {
  return createApp({ commit: 'abc1234', now: () => NOW, ...options });
}

/** Serves `fetch` on a free port of the loopback address and returns its base URL. */
async function serve(fetch: Fetch): Promise<string> {
  const server = await startServer(fetch, { port: 0, hostname: '127.0.0.1' });
  running.push(server);
  return `http://127.0.0.1:${String(server.port)}`;
}

const failed = (lines: readonly ProbeLine[]): string[] =>
  lines.filter((line) => !line.ok).map((line) => line.name);

describe('the done-when over HTTP (BE-01, D1)', () => {
  it("the probe's three lines pass against the running server", async () => {
    const base = await serve(realApp().fetch);

    const lines = await probeConfig(base);

    expect(lines.map((line) => line.name)).toStrictEqual([PARSES, NOT_MODIFIED, LIMITED]);
    expect(failed(lines), JSON.stringify(lines)).toStrictEqual([]);
    // The first two lines spend two requests; the 301st is then in the third line's fifteenth
    // batch of 20. The clock stands at the start of a minute.
    expect(lines[2]?.detail).toBe('429 within 300 requests, Retry-After 60 s, rate_limited');
  });

  it("the limiter keys on the socket's address, and a forged X-Forwarded-For changes nothing", async () => {
    const keys: string[] = [];
    const inner = createMemoryStore();
    const store: RateLimitStore = {
      hit: (key, windowMs, nowMs, overflowKey) => {
        keys.push(key);
        return inner.hit(key, windowMs, nowMs, overflowKey);
      },
    };
    const base = await serve(realApp({ rateLimitStore: store }).fetch);

    const statuses: number[] = [];
    for (let index = 0; index <= ADDRESS_MAX; index += 1) {
      // A fresh forged address on every request, in each header a client could write.
      const response = await fetch(`${base}/config`, {
        headers: {
          'X-Forwarded-For': `2001:db8::${index.toString(16)}`,
          'CF-Connecting-IP': `203.0.113.${String(index % 256)}`,
        },
      });
      await response.arrayBuffer();
      statuses.push(response.status);
    }

    expect(statuses.slice(0, ADDRESS_MAX)).toStrictEqual(Array<number>(ADDRESS_MAX).fill(200));
    expect(statuses.at(-1)).toBe(429);
    expect(new Set(keys)).toStrictEqual(new Set(['default:address:127.0.0.1']));
  });

  it('a 304 carries a Date header', async () => {
    const base = await serve(realApp().fetch);
    const first = await fetch(`${base}/config`);
    await first.arrayBuffer();

    const response = await fetch(`${base}/config`, {
      headers: { 'If-None-Match': first.headers.get('etag') ?? '' },
    });

    expect(response.status).toBe(304);
    // A 304 has no body and so no serverTime: the app measures its clock from Date (ADR 0024).
    const date = response.headers.get('date') ?? '';
    expect(date).toMatch(/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/);
    expect(Number.isFinite(Date.parse(date))).toBe(true);
  });

  it('the probe fails, naming the line, against a server with no limiter, one that answers a strong, changing ETag, and 429s whose Retry-After is 0 or differs from the body', async () => {
    // The real app over a store that counts nothing: every request is the first of its window.
    const unlimited: RateLimitStore = {
      hit: (_key, windowMs, nowMs) =>
        Promise.resolve({ count: 1, resetAtMs: Math.floor(nowMs / windowMs + 1) * windowMs }),
    };
    const noLimiter = await serve(realApp({ rateLimitStore: unlimited }).fetch);

    // The real app with its ETag replaced by a new strong one on every answer.
    const app = realApp();
    let served = 0;
    const changingEtag = await serve(async (request, env) => {
      const answer = await app.fetch(request, env);
      const response = new Response(answer.body, answer);
      served += 1;
      response.headers.set('ETag', `"v${String(served)}"`);
      return response;
    });

    // The real app with the Retry-After of its 429 replaced; the body still says 60.
    const retryAfter = async (value: string): Promise<string> => {
      const limitedApp = realApp();
      return serve(async (request, env) => {
        const answer = await limitedApp.fetch(request, env);
        if (answer.status !== 429) return answer;
        const response = new Response(answer.body, answer);
        response.headers.set('Retry-After', value);
        return response;
      });
    };
    const retryNow = await retryAfter('0');
    const retryDiffers = await retryAfter('30');

    const unlimitedLines = await probeConfig(noLimiter, { maxRequests: 60 });
    const changingLines = await probeConfig(changingEtag);
    const retryNowLines = await probeConfig(retryNow);
    const retryDiffersLines = await probeConfig(retryDiffers);

    expect(failed(unlimitedLines)).toStrictEqual([LIMITED]);
    expect(unlimitedLines[2]?.detail).toBe('no 429 in 60 requests: 60 × 200');
    expect(failed(changingLines)).toStrictEqual([NOT_MODIFIED]);
    expect(changingLines[1]?.detail).toMatch(/^200 to If-None-Match: "v1"/);
    expect(failed(retryNowLines)).toStrictEqual([LIMITED]);
    expect(retryNowLines[2]?.detail).toBe('429 within 300 requests, Retry-After 0');
    expect(failed(retryDiffersLines)).toStrictEqual([LIMITED]);
    expect(retryDiffersLines[2]?.detail).toBe(
      "429 within 300 requests, Retry-After 30 s, but the body's retryAfterSeconds is 60",
    );
  });
});

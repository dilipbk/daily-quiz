import { HTTPException } from 'hono/http-exception';
import { describe, expect, it } from 'vitest';
import { buildApp, createApp } from '../src/app.ts';
import { ApiError } from '../src/http/problem.ts';
import { createLogger } from '../src/observability/log.ts';
import { testDeps } from './support.ts';

const START = Date.UTC(2026, 11, 9, 12, 0, 0);

/** A clock the test moves by hand, and a logger that keeps its lines. */
function recorder() {
  const clock = { ms: START };
  const now = (): number => clock.ms;
  const lines: string[] = [];
  const logger = createLogger((line) => {
    lines.push(line);
  }, now);
  return { clock, now, lines, logger };
}

function testApp() {
  const { clock, now, lines, logger } = recorder();
  const app = buildApp(testDeps({ now, logger }), {}, {});
  return { app, clock, lines };
}

function parsed(lines: readonly string[]): Record<string, unknown>[] {
  return lines.map((line) => JSON.parse(line) as Record<string, unknown>);
}

// One JSON line per request, without personal data (roadmap §7, ADR 0087).
describe('JSON logs', () => {
  it('createLogger writes one JSON line with time, level and msg first, and drops undefined fields', () => {
    const { lines, logger } = recorder();

    logger.info('stopping on SIGTERM');
    logger.error('store failed', { error: 'TypeError', endpoint: undefined });

    expect(lines).toEqual([
      '{"time":"2026-12-09T12:00:00.000Z","level":"info","msg":"stopping on SIGTERM"}',
      '{"time":"2026-12-09T12:00:00.000Z","level":"error","msg":"store failed","error":"TypeError"}',
    ]);
  });

  it('a field can never overwrite time, level or msg', () => {
    const { lines, logger } = recorder();

    logger.info('real', { time: 'forged', level: 'debug', msg: 'forged', requestId: 'req_1' });

    expect(lines).toEqual([
      '{"time":"2026-12-09T12:00:00.000Z","level":"info","msg":"real","requestId":"req_1"}',
    ]);
  });

  it('one line per request, as JSON, with time, level, msg, requestId, endpoint, method, status and durationMs', async () => {
    const { app, clock, lines } = testApp();
    app.get('/config', (c) => {
      c.set('endpoint', 'config.get');
      clock.ms += 12;
      return c.json({ ok: true });
    });

    const first = await app.request('/config');
    const second = await app.request('/config');

    expect(lines).toHaveLength(2);
    expect(lines.every((line) => !line.includes('\n'))).toBe(true);
    expect(parsed(lines)).toEqual([
      {
        time: '2026-12-09T12:00:00.012Z',
        level: 'info',
        msg: 'request',
        requestId: first.headers.get('x-request-id'),
        endpoint: 'config.get',
        method: 'GET',
        status: 200,
        durationMs: 12,
      },
      {
        time: '2026-12-09T12:00:00.024Z',
        level: 'info',
        msg: 'request',
        requestId: second.headers.get('x-request-id'),
        endpoint: 'config.get',
        method: 'GET',
        status: 200,
        durationMs: 12,
      },
    ]);
  });

  it('a line holds no address, query string, header value or error message', async () => {
    const { app, lines } = testApp();
    app.get('/config', (c) => c.json({ ok: true }));
    app.get('/boom', () => {
      throw new Error('do-not-leak');
    });
    const sent = { headers: { Authorization: 'Bearer do-not-log' } };
    // What @hono/node-server hands the app: the socket the request came in on.
    const env = { incoming: { socket: { remoteAddress: '203.0.113.9' } } };

    const ok = await app.request('/config?email=a@example.com', sent, env);
    const failed = await app.request('/boom?email=a@example.com', sent, env);

    expect([ok.status, failed.status]).toEqual([200, 500]);
    expect(lines).toHaveLength(2);
    for (const secret of ['203.0.113.9', 'a@example.com', 'do-not-log', 'do-not-leak']) {
      expect(lines.join('\n'), secret).not.toContain(secret);
    }
  });

  it("an unexpected error logs level error with the error's name only", async () => {
    const { app, lines } = testApp();
    app.get('/boom', () => {
      throw new TypeError('row (email)=(do-not-leak@example.com)');
    });

    const response = await app.request('/boom');

    // Exactly one line for the request: the error handler writes none of its own.
    expect(parsed(lines)).toEqual([
      {
        time: '2026-12-09T12:00:00.000Z',
        level: 'error',
        msg: 'request',
        requestId: response.headers.get('x-request-id'),
        endpoint: 'none',
        method: 'GET',
        status: 500,
        durationMs: 0,
        error: 'TypeError',
      },
    ]);
    expect(lines.join('\n')).not.toContain('do-not-leak');
  });

  it('an error thrown on purpose logs level info with no error name', async () => {
    const { app, lines } = testApp();
    app.get('/unavailable', () => {
      throw new ApiError('service_unavailable', { detail: 'do-not-leak', retryAfterSeconds: 5 });
    });
    app.get('/bad', () => {
      throw new HTTPException(400, { message: 'do-not-leak' });
    });

    await app.request('/unavailable');
    await app.request('/bad');

    expect(parsed(lines)).toEqual([
      expect.objectContaining({ level: 'info', status: 503 }),
      expect.objectContaining({ level: 'info', status: 400 }),
    ]);
    expect(parsed(lines).filter((line) => Object.hasOwn(line, 'error'))).toEqual([]);
    expect(lines.join('\n')).not.toContain('do-not-leak');
  });

  it('/health writes no line', async () => {
    const { now, lines, logger } = recorder();
    const app = createApp({ commit: 'abc1234', now, logger });

    const health = await app.request('/health');

    expect(health.status).toBe(200);
    expect(lines).toEqual([]);
    // The same app does log, so the silence above is /health's own.
    await app.request('/nothing-here');
    expect(lines).toHaveLength(1);
  });

  it('an unmatched path logs endpoint "none"', async () => {
    const { now, lines, logger } = recorder();
    const app = createApp({ commit: 'abc1234', now, logger });

    const response = await app.request('/nothing-here');

    expect(response.status).toBe(404);
    expect(parsed(lines)).toEqual([
      {
        time: '2026-12-09T12:00:00.000Z',
        level: 'info',
        msg: 'request',
        requestId: response.headers.get('x-request-id'),
        endpoint: 'none',
        method: 'GET',
        status: 404,
        durationMs: 0,
      },
    ]);
  });
});

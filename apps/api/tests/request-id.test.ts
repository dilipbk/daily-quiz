import { problemSchema } from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { nobody } from '../src/http/access.ts';
import { silentLogger } from '../src/observability/log.ts';
import { noReporter } from '../src/observability/reporter.ts';

function testApp() {
  const app = buildApp(
    { now: () => 0, logger: silentLogger, reporter: noReporter, resolvePrincipal: nobody },
    {},
    {},
  );
  app.get('/ok', (c) => c.json({ ok: true }));
  app.get('/boom', () => {
    throw new Error('boom');
  });
  return app;
}

// The server names every request, and the name reaches the caller and the logs (ADR 0064, 0066).
describe('request ids', () => {
  it('every answer carries X-Request-Id', async () => {
    const app = testApp();

    for (const [path, status] of [
      ['/ok', 200],
      ['/nothing-here', 404],
      ['/boom', 500],
    ] as const) {
      const response = await app.request(path);

      expect(response.status, path).toBe(status);
      expect(response.headers.get('x-request-id'), path).not.toBeNull();
    }
  });

  it('ids match /^req_[0-9a-f]{32}$/ and differ between requests', async () => {
    const app = testApp();
    const ids = new Set<string | null>();

    for (let i = 0; i < 20; i += 1) {
      const id = (await app.request('/ok')).headers.get('x-request-id');

      expect(id).toMatch(/^req_[0-9a-f]{32}$/);
      ids.add(id);
    }
    expect(ids.size).toBe(20);
  });

  it('an incoming X-Request-Id is not echoed', async () => {
    const app = testApp();
    const sent = 'req_0123456789abcdef0123456789abcdef';

    for (const path of ['/ok', '/nothing-here', '/boom']) {
      const response = await app.request(path, { headers: { 'X-Request-Id': sent } });
      const text = await response.text();

      expect(response.headers.get('x-request-id'), path).not.toBe(sent);
      expect(text, path).not.toContain(sent);
    }
  });

  it("a problem's requestId equals the header", async () => {
    const app = testApp();

    for (const path of ['/nothing-here', '/boom']) {
      const response = await app.request(path);
      const body = problemSchema.parse(await response.json());

      expect(body.requestId, path).toBe(response.headers.get('x-request-id'));
    }
  });
});

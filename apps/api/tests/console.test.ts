import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import type { ApiEnv } from '../src/app.ts';
import { mountConsole } from '../src/console.ts';

// The built console, served at /console (ADR 0112).
function consoleApp(built = true): Hono<ApiEnv> {
  const root = mkdtempSync(join(tmpdir(), 'console-'));
  if (built) {
    mkdirSync(join(root, 'assets'));
    writeFileSync(join(root, 'index.html'), '<!doctype html><div id="root"></div>');
    writeFileSync(join(root, 'assets', 'index-abc123.js'), 'console.log(1)');
  }
  writeFileSync(join(root, '..', 'outside.txt'), 'secret');
  const app = new Hono<ApiEnv>();
  mountConsole(app, root);
  return app;
}

describe('the console mount', () => {
  it('SEC-08: serves the page at /console under a policy that allows no inline script', async () => {
    for (const path of ['/console', '/console/']) {
      const response = await consoleApp().request(path);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('text/html');
      expect(await response.text()).toContain('<div id="root">');
      const policy = response.headers.get('content-security-policy') ?? '';
      expect(policy).toContain("default-src 'self'");
      expect(policy).toContain("frame-ancestors 'none'");
      expect(policy).not.toMatch(/script-src|unsafe-eval/);
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(response.headers.get('cache-control')).toBe('no-cache');
    }
  });

  it('serves a hashed asset as immutable, and answers 404 for one that is gone', async () => {
    const app = consoleApp();
    const asset = await app.request('/console/assets/index-abc123.js');
    expect(asset.status).toBe(200);
    expect(asset.headers.get('content-type')).toContain('javascript');
    expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    const gone = await app.request('/console/assets/index-old.js');
    expect(gone.status).toBe(404);
    // A rolling deploy can ask for an asset before this instance has it: never cache the miss.
    expect(gone.headers.get('cache-control')).toBe('no-cache');
  });

  it('answers the page for any other path, and never a file outside the build', async () => {
    const app = consoleApp();
    for (const path of [
      '/console/review-queue',
      '/console/../outside.txt',
      '/console/%2e%2e/outside.txt',
      '/console/%252e%252e/outside.txt',
      '/console/..%2foutside.txt',
      '/console/..%5coutside.txt',
      '/console//../outside.txt',
    ]) {
      const response = await app.request(path);
      expect(await response.text()).not.toContain('secret');
    }
    expect(await (await app.request('/console/review-queue')).text()).toContain('<div id="root">');
  });

  it('is not mounted when the console was never built', async () => {
    expect((await consoleApp(false).request('/console')).status).toBe(404);
  });
});

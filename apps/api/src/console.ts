// The admin console's built files, served at /console outside the registry (ADR 0112). The files
// are public; what they call is not.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import type { Hono } from 'hono';
import type { ApiEnv } from './app.ts';

// No inline script and nothing from another origin. Styles are the exception: MUI writes its
// rules into <style> elements at run time. Math is drawn as a `data:` image (SEC-08).
const POLICY = [
  "default-src 'self'",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const BUILT = join(import.meta.dirname, '../../admin/dist');

/** Mounts `GET /console/*` from `root`. Without a build there (a test, a bare checkout): nothing. */
export function mountConsole(app: Hono<ApiEnv>, root = BUILT): void {
  const page = join(root, 'index.html');
  if (!existsSync(page)) return;
  const isAsset = (path: string) => path.startsWith('/console/assets/');

  app.use('/console/*', async (c, next) => {
    c.set('endpoint', 'console');
    c.header('Content-Security-Policy', POLICY);
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'no-referrer');
    await next();
    // Vite names an asset by its hash, so a hit never changes. A miss, mid-deploy, may: like the
    // page that names the assets, it is never cached. (serveStatic's onFound runs too late.)
    c.header(
      'Cache-Control',
      isAsset(c.req.path) && c.res.ok ? 'public, max-age=31536000, immutable' : 'no-cache',
    );
  });
  app.get(
    '/console/*',
    serveStatic({ root, rewriteRequestPath: (path) => path.slice('/console'.length) }),
  );
  // Any other path is the page's own route. A missing asset stays a 404, never the page.
  const servePage = serveStatic({ path: page });
  app.get('/console/*', (c, next) => (isAsset(c.req.path) ? next() : servePage(c, next)));
}

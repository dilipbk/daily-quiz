import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// Spec §18.6: an error boundary per route. A new route file without one fails here.
const app = join(import.meta.dirname, '..', '..', '..', 'apps', 'mobile', 'src', 'app');

it('every route file of the app exports ErrorBoundary', () => {
  const routes = readdirSync(app, { recursive: true, encoding: 'utf8' }).filter(
    (file) => file.endsWith('.tsx') && !file.split('/').pop()?.startsWith('+'),
  );
  expect(routes.length).toBeGreaterThan(8);
  const missing = routes.filter(
    (file) => !/export \{[^}]*\bErrorBoundary\b/.test(readFileSync(join(app, file), 'utf8')),
  );
  expect(missing).toEqual([]);
});

// A real API on a throwaway Postgres, for another package's tests: the database tests' own
// container and migrations, then `main.ts api` on a free port. It prints {"url": …} on stdout
// once /health answers, and stops both on SIGTERM. Development only.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import setup from '../tests/db/global-setup.ts';
import { TEMPLATE_DATABASE, type DatabaseServer } from '../tests/db/server.ts';

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const address = probe.address();
      probe.close(() => {
        if (address !== null && typeof address === 'object') resolve(address.port);
        else reject(new Error('The probe socket has no port.'));
      });
    });
  });
}

const servers: DatabaseServer[] = [];
const stopDatabase = await setup({ provide: (_key, value) => servers.push(value) });
const [database] = servers;
if (database === undefined) throw new Error('The database setup provided no server.');

const port = await freePort();
const key = () => randomBytes(32).toString('base64url');
const api = spawn(
  process.execPath,
  [fileURLToPath(new URL('../src/main.ts', import.meta.url)), 'api'],
  {
    // The API logs on stdout; ours carries only the URL.
    stdio: ['ignore', 2, 2],
    env: {
      PATH: process.env.PATH,
      PORT: String(port),
      // Nothing clones the template here, so the API may hold connections to it.
      DATABASE_URL: database.appUrl.replace('/postgres?', `/${TEMPLATE_DATABASE}?`),
      RATE_LIMIT_HASH_KEY: key(),
      AUTH_SECRET: key(),
    },
  },
);

async function stop(): Promise<never> {
  api.kill('SIGTERM');
  await stopDatabase();
  process.exit(0);
}
process.once('SIGTERM', () => void stop());
process.once('SIGINT', () => void stop());

const url = `http://127.0.0.1:${String(port)}`;
for (let attempt = 0; ; attempt += 1) {
  const up = await fetch(`${url}/health`).then(
    (response) => response.ok,
    () => false,
  );
  if (up) break;
  if (attempt === 100 || api.exitCode !== null) {
    console.error('The API did not start.');
    await stop();
  }
  await new Promise((resolve) => setTimeout(resolve, 100));
}
console.log(JSON.stringify({ url }));

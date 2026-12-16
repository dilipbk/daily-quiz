// Test support, in JavaScript because the app's type check knows no Node: a real API from
// apps/api/scripts/test-server.ts, and a fetch over Node's own HTTP, since under jest-expo the
// global `fetch` is Expo's, with no native side.
/* global __dirname, Headers, Response */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { createServer, request } from 'node:http';
import { join } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';

export async function startApi() {
  const script = join(__dirname, '../../api/scripts/test-server.ts');
  const server = spawn(process.execPath, [script], { stdio: ['ignore', 'pipe', 'inherit'] });
  const first = await createInterface(server.stdout)[Symbol.asyncIterator]().next();
  if (first.done)
    throw new Error('The test API did not start. It needs Docker: see its output above.');
  // Waits for the exit: a Jest worker that ends before its child is reported as a leak.
  const stop = () =>
    new Promise((resolve) => {
      server.once('exit', () => resolve());
      server.kill('SIGTERM');
    });
  return { url: JSON.parse(first.value).url, stop };
}

/** A port that takes a connection and never answers. */
export async function silentServer() {
  const server = createServer(() => undefined);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const stop = () =>
    new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  return { url: `http://127.0.0.1:${String(server.address().port)}`, stop };
}

export function nodeFetch(input, init = {}) {
  return new Promise((resolve, reject) => {
    const headers = Object.fromEntries(new Headers(init.headers).entries());
    const sent = request(String(input), { method: init.method ?? 'GET', headers }, (answer) => {
      const chunks = [];
      answer.on('data', (chunk) => chunks.push(chunk));
      answer.on('end', () => {
        resolve(
          // `Response` refuses even an empty body with a 204 or a 304.
          new Response(chunks.length === 0 ? null : Buffer.concat(chunks), {
            status: answer.statusCode,
            headers: answer.headers,
          }),
        );
      });
    });
    sent.on('error', reject);
    init.signal?.addEventListener('abort', () => sent.destroy(new Error('Aborted')));
    sent.end(init.body);
  });
}

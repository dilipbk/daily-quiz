// Test support, in JavaScript because the app's type check knows no Node: a real API from
// apps/api/scripts/test-server.ts, and a fetch over Node's own HTTP, since under jest-expo the
// global `fetch` is Expo's, with no native side.
/* global __dirname, Headers, Response */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { join } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';

export async function startApi() {
  const script = join(__dirname, '../../../api/scripts/test-server.ts');
  const server = spawn(process.execPath, [script], { stdio: ['ignore', 'pipe', 'inherit'] });
  const first = await createInterface(server.stdout)[Symbol.asyncIterator]().next();
  if (first.done)
    throw new Error('The test API did not start. It needs Docker: see its output above.');
  return { url: JSON.parse(first.value).url, stop: () => server.kill('SIGTERM') };
}

export function nodeFetch(input, init = {}) {
  return new Promise((resolve, reject) => {
    const headers = Object.fromEntries(new Headers(init.headers).entries());
    const sent = request(String(input), { method: init.method ?? 'GET', headers }, (answer) => {
      const chunks = [];
      answer.on('data', (chunk) => chunks.push(chunk));
      answer.on('end', () => {
        resolve(
          new Response(Buffer.concat(chunks), {
            status: answer.statusCode,
            headers: answer.headers,
          }),
        );
      });
    });
    sent.on('error', reject);
    sent.end(init.body);
  });
}

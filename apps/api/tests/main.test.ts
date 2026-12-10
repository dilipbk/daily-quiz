import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { SHUTDOWN_DEADLINE_MS } from '../src/server.ts';
import { open } from './sockets.ts';

// The entry point as the image runs it: `node src/main.ts api`, Node on its own with no Vitest
// handlers in the way. It logs the start-up lines and stops on the platform's signal (BE-07).

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url));

interface Api {
  readonly child: ChildProcess;
  readonly port: number;
  /** Every line the process wrote to stdout so far. */
  readonly lines: () => string[];
  /** Resolves with the exit code and when the process exited. */
  readonly exited: Promise<{ code: number | null; at: number }>;
}

const children: ChildProcess[] = [];

afterEach(() => {
  for (const child of children.splice(0)) child.kill('SIGKILL');
});

/** A port free a moment ago: `main.ts` refuses `PORT=0`, so the test picks one. */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  await new Promise((resolve) => server.close(resolve));
  if (typeof address !== 'object' || address === null) throw new Error('no port');
  return address.port;
}

/** Starts the API and resolves once it has logged its last start-up line, the address source. */
async function startApi(env: Record<string, string> = {}): Promise<Api> {
  const port = await freePort();
  const child = spawn(process.execPath, [MAIN, 'api'], {
    env: { PATH: process.env.PATH ?? '', PORT: String(port), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
  child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
  const exited = new Promise<{ code: number | null; at: number }>((resolve) => {
    child.once('exit', (code) => {
      resolve({ code, at: performance.now() });
    });
  });
  const listening = new Promise<void>((resolve, reject) => {
    const check = (): void => {
      if (stdout.includes('the rate limit keys')) resolve();
    };
    child.stdout.on('data', check);
    void exited.then(({ code }) => {
      reject(new Error(`the API exited ${String(code)} before listening: ${stderr}`));
    });
  });
  await listening;
  const lines = (): string[] => stdout.split('\n').filter((line) => line !== '');
  return { child, port, lines, exited };
}

function parsed(lines: readonly string[]): Record<string, unknown>[] {
  return lines.map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe('node src/main.ts api', () => {
  it('with CLIENT_IP_HEADER unset, start-up logs the warning that every caller shares one bucket', async () => {
    const api = await startApi();

    const warnings = parsed(api.lines()).filter(({ level }) => level === 'warn');
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0]?.msg)).toMatch(/^CLIENT_IP_HEADER is not set: /);
  });

  it('with CLIENT_IP_HEADER=Fly-Client-IP, start-up logs the trusted header by name', async () => {
    const api = await startApi({ CLIENT_IP_HEADER: 'Fly-Client-IP' });

    const lines = parsed(api.lines());
    expect(lines.filter(({ level }) => level === 'warn')).toEqual([]);
    expect(lines.filter(({ clientIpHeader }) => clientIpHeader === 'Fly-Client-IP')).toEqual([
      expect.objectContaining({
        level: 'info',
        msg: 'the rate limit keys on the client address from a trusted header',
      }),
    ]);
  });

  it('SIGTERM with a half-sent request head open exits 0 without waiting for the stop deadline', async () => {
    const api = await startApi();
    const caller = await open(api.port, { halfOpen: false });
    caller.socket.write('GET /health HTTP/1.1\r\nHost: loc');
    await new Promise((resolve) => setTimeout(resolve, 100));
    const signalled = performance.now();

    api.child.kill('SIGTERM');
    const { code, at } = await api.exited;

    expect(code).toBe(0);
    expect(at - signalled).toBeLessThan(1_500);
    expect(SHUTDOWN_DEADLINE_MS).toBe(4_000);
    const messages = parsed(api.lines()).map(({ msg }) => msg);
    expect(messages).toContain('stopping on SIGTERM');
    expect(messages.some((msg) => String(msg).startsWith('stopped (clean)'))).toBe(true);
  }, 10_000);
});

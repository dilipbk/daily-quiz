import { createServer, type AddressInfo, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrate } from '../src/migrate.ts';

// These need no database. The smoke script proves the rest against real Postgres (ADR 0080).
const migrations = fileURLToPath(new URL('../migrations', import.meta.url));

async function migrate(
  env: NodeJS.ProcessEnv,
  signal?: AbortSignal,
): Promise<{ code: number; output: string }> {
  const lines: string[] = [];
  const code = await runMigrate({ env, dir: migrations, log: (line) => lines.push(line), signal });
  return { code, output: lines.join('\n') };
}

/** A database that accepts connections and never answers, so a run waits on it. */
interface SilentDatabase {
  readonly url: string;
  connections(): number;
  close(): Promise<void>;
}

const opened: SilentDatabase[] = [];

async function silentDatabase(): Promise<SilentDatabase> {
  const sockets = new Set<Socket>();
  const server = createServer((socket) => sockets.add(socket));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const database: SilentDatabase = {
    url: `postgresql://smoke:do-not-print@127.0.0.1:${String(port)}/none?sslmode=disable`,
    connections: () => sockets.size,
    close: () => {
      for (const socket of sockets) socket.destroy();
      return new Promise((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    },
  };
  opened.push(database);
  return database;
}

async function until(condition: () => boolean): Promise<void> {
  const deadline = performance.now() + 2_000;
  while (!condition()) {
    if (performance.now() > deadline) throw new Error('timed out');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((database) => database.close()));
});

describe('runMigrate', () => {
  it('refuses to start without MIGRATION_DATABASE_URL, even when DATABASE_URL is set', async () => {
    const { code, output } = await migrate({
      DATABASE_URL: 'postgresql://app:do-not-print@127.0.0.1:1/app?sslmode=disable',
    });

    expect(code).toBe(1);
    expect(output).toContain('MIGRATION_DATABASE_URL');
    expect(output).not.toContain('do-not-print');
  });

  it('exits 1 when the database is unreachable and never prints the connection string', async () => {
    const { code, output } = await migrate({
      MIGRATION_DATABASE_URL: 'postgresql://smoke:do-not-print@127.0.0.1:1/none?sslmode=disable',
    });

    expect(code).toBe(1);
    expect(output).toMatch(/^migrate failed: .+/m);
    expect(output).not.toContain('do-not-print');
  });
});

// Node is PID 1 in the container, where a signal with no handler does nothing: a platform
// stopping a release would wait out its kill timeout and SIGKILL the run (ADR 0080).
describe('runMigrate when the platform stops it', () => {
  it.each([
    ['SIGTERM', 143],
    ['SIGINT', 130],
  ] as const)(
    'on %s while it waits for the database, stops at once and exits %i',
    async (signal, code) => {
      const database = await silentDatabase();
      const controller = new AbortController();
      const started = performance.now();

      const run = migrate({ MIGRATION_DATABASE_URL: database.url }, controller.signal);
      await until(() => database.connections() === 1);
      controller.abort(signal);
      const { code: exitCode, output } = await run;

      expect(exitCode).toBe(code);
      expect(performance.now() - started).toBeLessThan(2_000);
      expect(output).toContain(`migrate stopped on ${signal}`);
      expect(output).not.toContain('do-not-print');
    },
  );

  it('does not connect when the signal arrived first', async () => {
    const database = await silentDatabase();
    const controller = new AbortController();
    controller.abort('SIGTERM');

    const { code } = await migrate({ MIGRATION_DATABASE_URL: database.url }, controller.signal);

    expect(code).toBe(143);
    expect(database.connections()).toBe(0);
  });
});

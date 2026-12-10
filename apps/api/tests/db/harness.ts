import { randomBytes } from 'node:crypto';
import { Client, Pool } from 'pg';
import { afterAll, beforeAll, inject } from 'vitest';
import { TEMPLATE_DATABASE } from './server.ts';

// A database of its own for each test file, cloned from the template the global setup migrated
// (D5, BE-02). Files run in parallel and share nothing; tests in a file run in order and share
// its database.

export interface TestDatabase {
  /** Connects as app_api, as the API does. */
  readonly appUrl: string;
  /** Connects as app_owner: for migrations and catalog reads only. */
  readonly ownerUrl: string;
  /**
   * Connects to this database as the container's superuser: for cluster-level negative controls
   * only, such as making a role the API must refuse. Roles are cluster-wide and files run in
   * parallel, so a test names its roles uniquely and drops them itself.
   */
  readonly adminUrl: string;
  /** A pool connected as app_api, closed after the file's tests. */
  readonly pool: Pool;
  /** Another pool as app_api to the same database, for tests that need a second one. Closed after the file's tests. */
  createPool(): Pool;
}

/** Postgres's SQLSTATE when the template has a session connected to it. */
const TEMPLATE_IN_USE = '55006';
const CLONE_ATTEMPTS = 10;

/** The one place a test pool is made. */
function openPool(url: string): Pool {
  return new Pool({ connectionString: url });
}

function withDatabase(url: string, name: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${name}`;
  return parsed.toString();
}

async function asAdmin<T>(adminUrl: string, work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

async function clone(adminUrl: string, name: string): Promise<void> {
  await asAdmin(adminUrl, async (client) => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        await client.query(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE_DATABASE} OWNER app_owner`);
        return;
      } catch (error) {
        // Several files cloning at once can see each other's brief connection to the template.
        const code = (error as { code?: unknown }).code;
        if (code !== TEMPLATE_IN_USE || attempt === CLONE_ATTEMPTS) throw error;
        await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
      }
    }
  });
}

/** Call once at the top of a test file, per database the file needs. */
export function useTestDatabase(): TestDatabase {
  const server = inject('databaseServer');
  const name = `test_${randomBytes(8).toString('hex')}`;
  const appUrl = withDatabase(server.appUrl, name);
  const pools: Pool[] = [];
  let pool: Pool | undefined;

  const createPool = (): Pool => {
    const created = openPool(appUrl);
    pools.push(created);
    return created;
  };

  beforeAll(async () => {
    await clone(server.adminUrl, name);
    pool = createPool();
  });

  afterAll(async () => {
    // Settled, not all: one pool that fails to end must not leave the database behind.
    await Promise.allSettled(pools.map((open) => open.end()));
    await asAdmin(server.adminUrl, (client) =>
      client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`),
    );
  });

  return {
    appUrl,
    ownerUrl: withDatabase(server.ownerUrl, name),
    adminUrl: withDatabase(server.adminUrl, name),
    get pool(): Pool {
      if (pool === undefined) throw new Error('The test database is ready only inside a test.');
      return pool;
    },
    createPool,
  };
}

/** Runs `run(0)` … `run(n - 1)`, every one started before any is awaited. */
export async function inParallel<T>(n: number, run: (i: number) => Promise<T>): Promise<T[]> {
  return Promise.all(Array.from({ length: n }, (_, i) => run(i)));
}

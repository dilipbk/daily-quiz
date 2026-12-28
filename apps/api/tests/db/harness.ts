import { randomBytes } from 'node:crypto';
import { Client, Pool, type PoolClient } from 'pg';
import { afterAll, beforeAll, expect, inject } from 'vitest';
import { MAIN_SESSION } from '../../src/db/pool.ts';
import { TEMPLATE_DATABASE } from './server.ts';

// A database of its own for each test file, cloned from the template the global setup migrated
// (D5, BE-02). Files run in parallel and share nothing; tests in a file run in order and share
// its database.

export interface TestDatabase {
  /** Connects as app_api, as the API does. */
  readonly appUrl: string;
  /** Connects as app_admin, as the admin endpoints and the staff command do. */
  readonly staffUrl: string;
  /** Connects as app_owner: for migrations and catalog reads only. */
  readonly ownerUrl: string;
  /** The Postgres container's id, for running a tool its image ships (`pg_dump`). */
  readonly containerId: string;
  /**
   * Connects to this database as the container's superuser: for cluster-level negative controls
   * only, such as making a role the API must refuse. Roles are cluster-wide and files run in
   * parallel, so a test names its roles uniquely and drops them itself.
   */
  readonly adminUrl: string;
  /** A pool connected as app_api, closed after the file's tests. Its statements are counted. */
  readonly pool: Pool;
  /** A pool connected as app_admin, the admin endpoints' role. Counted and closed the same way. */
  readonly staffPool: Pool;
  /**
   * Another pool as app_api to the same database, for tests that need a second one. Closed after
   * the file's tests. Its statements are counted with the first pool's.
   */
  createPool(): Pool;
}

/** What `countQueries` saw: each statement's text with its `$1` placeholders, never a value. */
export interface QueryLog {
  readonly count: number;
  readonly statements: readonly string[];
}

/** One per TestDatabase: where its pools' statements go while `countQueries` is running. */
interface Recorder {
  statements: string[] | undefined;
}

const recorders = new WeakMap<TestDatabase, Recorder>();

/** Postgres's SQLSTATE when the template has a session connected to it. */
const TEMPLATE_IN_USE = '55006';
const CLONE_ATTEMPTS = 10;

/** A statement's text from `query`'s first argument: a string, or a config or query object. */
function textOf(query: unknown): string {
  if (typeof query === 'string') return query;
  const text = (query as { text?: unknown } | null)?.text;
  return typeof text === 'string' ? text : '(a statement with no text)';
}

/**
 * Wraps a client's `query` so each statement it sends is recorded. Every statement a pool sends
 * goes through a client, `pool.query` included, so wrapping clients counts each exactly once.
 */
function instrument(client: PoolClient, recorder: Recorder): void {
  const query = client.query.bind(client) as (...args: unknown[]) => unknown;
  const counted = (...args: unknown[]): unknown => {
    recorder.statements?.push(textOf(args[0]));
    return query(...args);
  };
  Object.assign(client, { query: counted });
}

/**
 * The one place a test pool is made, with the session of the API's main pool (its time zone and
 * timeouts), so a test runs in the session production has (D3). A test that needs a longer
 * statement makes its own pool and says why. The pool emits `connect` once per client it opens,
 * before handing it out, so each client is wrapped once and every statement on it is seen (D6).
 */
function openPool(url: string, recorder: Recorder): Pool {
  // Not production's 2 s: on a busy machine the last of 50 parallel requests waits longer for one
  // of the 10 connections, and fails a test that isn't about speed.
  const pool = new Pool({
    connectionString: url,
    ...MAIN_SESSION,
    connectionTimeoutMillis: 20_000,
  });
  pool.on('connect', (client) => {
    instrument(client, recorder);
  });
  // pool.end() answers before its idle sessions have closed, so the DROP ... WITH (FORCE) that
  // follows can end one first (57P01). With no listener that error would fail the run.
  pool.on('error', (error) => {
    if ((error as { code?: unknown }).code !== '57P01') throw error;
  });
  return pool;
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
  const recorder: Recorder = { statements: undefined };
  let pool: Pool | undefined;
  let staffPool: Pool | undefined;

  const open = (url: string): Pool => {
    const created = openPool(url, recorder);
    pools.push(created);
    return created;
  };
  const createPool = (): Pool => open(appUrl);

  beforeAll(async () => {
    await clone(server.adminUrl, name);
    pool = createPool();
    staffPool = open(withDatabase(server.staffUrl, name));
  });

  afterAll(async () => {
    // Settled, not all: one pool that fails to end must not leave the database behind.
    await Promise.allSettled(pools.map((opened) => opened.end()));
    await asAdmin(server.adminUrl, (client) =>
      client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`),
    );
  });

  const db: TestDatabase = {
    appUrl,
    staffUrl: withDatabase(server.staffUrl, name),
    ownerUrl: withDatabase(server.ownerUrl, name),
    containerId: server.containerId,
    adminUrl: withDatabase(server.adminUrl, name),
    get pool(): Pool {
      if (pool === undefined) throw new Error('The test database is ready only inside a test.');
      return pool;
    },
    get staffPool(): Pool {
      if (staffPool === undefined)
        throw new Error('The test database is ready only inside a test.');
      return staffPool;
    },
    createPool,
  };
  recorders.set(db, recorder);
  return db;
}

/** Runs `run` and records every statement sent on `db`'s pools while it is in flight. */
export async function countQueries<T>(
  db: TestDatabase,
  run: () => Promise<T>,
): Promise<{ result: T; queries: QueryLog }> {
  const recorder = recorders.get(db);
  if (recorder === undefined)
    throw new Error('countQueries needs a database from useTestDatabase.');
  if (recorder.statements !== undefined) throw new Error('countQueries does not nest.');
  const statements: string[] = [];
  recorder.statements = statements;
  try {
    const result = await run();
    return { result, queries: { count: statements.length, statements } };
  } finally {
    recorder.statements = undefined;
  }
}

/**
 * Runs `run` and fails when it sends more than `max` statements, listing them in order so an
 * N+1 shows itself. A round trip is the cost, so BEGIN and COMMIT count.
 */
export async function expectAtMostQueries<T>(
  db: TestDatabase,
  max: number,
  run: () => Promise<T>,
): Promise<T> {
  const { result, queries } = await countQueries(db, run);
  if (queries.count > max) {
    const listed = queries.statements.map((text, i) => `${String(i + 1)}. ${text.trim()}`);
    throw new Error(
      `${String(queries.count)} statements against a budget of ${String(max)}:\n${listed.join('\n')}`,
    );
  }
  return result;
}

/**
 * Runs `run` and fails unless it sends exactly `count` statements: over is a regression, and
 * under means the budget is stale. The failure lists the statements in order.
 */
export async function expectExactQueries<T>(
  db: TestDatabase,
  count: number,
  run: () => Promise<T>,
): Promise<T> {
  const { result, queries } = await countQueries(db, run);
  expect(queries.statements, `a budget of ${String(count)}`).toHaveLength(count);
  return result;
}

/**
 * The plan of `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` for `statement`, run as the
 * application's role. ANALYZE runs the statement, so explain a write only on rows a test owns.
 */
export async function explainOf(
  db: TestDatabase,
  statement: { sql: string; params: readonly unknown[] },
): Promise<unknown> {
  const result = await db.pool.query<{ 'QUERY PLAN': unknown }>(
    `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${statement.sql}`,
    [...statement.params],
  );
  return result.rows[0]?.['QUERY PLAN'];
}

const INDEX_SCANS: ReadonlySet<string> = new Set([
  'Index Scan',
  'Index Only Scan',
  'Bitmap Index Scan',
]);

/** Every node of a JSON plan, depth first. */
function planNodes(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(planNodes);
  if (typeof value !== 'object' || value === null) return [];
  const node = value as Record<string, unknown>;
  const children = [node.Plan, node.Plans].flatMap(planNodes);
  return 'Node Type' in node ? [node, ...children] : children;
}

/** Fails unless the plan scans `indexName`, naming the plan's node types when it does not. */
export function expectIndexUsed(plan: unknown, indexName: string): void {
  const nodes = planNodes(plan);
  const used = nodes.some(
    (node) => INDEX_SCANS.has(String(node['Node Type'])) && node['Index Name'] === indexName,
  );
  if (!used) {
    const types = nodes.map((node) => String(node['Node Type'])).join(', ');
    throw new Error(`The plan does not scan ${indexName}; its nodes: ${types || 'none'}.`);
  }
}

/** Runs `run(0)` … `run(n - 1)`, every one started before any is awaited. */
export async function inParallel<T>(n: number, run: (i: number) => Promise<T>): Promise<T[]> {
  return Promise.all(Array.from({ length: n }, (_, i) => run(i)));
}

/**
 * Waits until `sessions` of the database wait for a lock in a statement like `pattern`. It asks
 * on the pool, because a transaction sees one unchanging snapshot of `pg_stat_activity`.
 */
export async function waitingOnLock(
  db: TestDatabase,
  pattern: string,
  sessions = 1,
): Promise<void> {
  await expect
    .poll(
      async () => {
        const { rows } = await db.pool.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE $1`,
          [pattern],
        );
        return rows[0]?.n;
      },
      { timeout: 4_000, interval: 20 },
    )
    .toBe(sessions);
}

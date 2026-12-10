import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Client } from 'pg';
import { getContainerRuntimeClient } from 'testcontainers';
import type { ProvidedContext } from 'vitest';
import { runMigrate } from '../../src/migrate.ts';

// One Postgres container for the whole `api-db` run, and one migrated template that each test
// file clones (D5, BE-02). Every run proves the migrations apply from nothing, as a role that is
// not a superuser, which is what Neon gives us.

/** The image compose.yaml pins, digest and all: a test fails if the two drift apart. */
export const POSTGRES_IMAGE =
  'postgres:18.7-trixie@sha256:eb63372c1e05c755f55fa30cbd07aecc443676fc6c0fa90b9002d01537841e1a';

/** The database every test file clones. Nothing stays connected to it once it is migrated. */
export const TEMPLATE_DATABASE = 'app_template';

/** How a test file reaches the run's server. Each URL names the `postgres` database. */
export interface DatabaseServer {
  /** The container's superuser: creates and drops the per-file databases, nothing else. */
  readonly adminUrl: string;
  /** `app_owner`, the non-superuser that owns each database and runs the migrations. */
  readonly ownerUrl: string;
  /** `app_api`, what the API connects as. */
  readonly appUrl: string;
}

declare module 'vitest' {
  export interface ProvidedContext {
    databaseServer: DatabaseServer;
  }
}

/**
 * The part of Vitest's TestProject the setup uses. Importing the type from `vitest/node` would
 * bring Vite's DOM typings into the API's typecheck, where they hide `duplex` from `RequestInit`.
 */
interface SetupProject {
  provide<K extends keyof ProvidedContext>(key: K, value: ProvidedContext[K]): void;
}

const bootstrap = fileURLToPath(new URL('../../db/bootstrap.sql', import.meta.url));
const migrations = fileURLToPath(new URL('../../migrations', import.meta.url));

/** A password that lives as long as the container, which lives in memory and only on this host. */
function throwaway(): string {
  return randomBytes(16).toString('hex');
}

function urlFor(host: string, port: number, user: string, password: string): string {
  return `postgresql://${user}:${password}@${host}:${String(port)}/postgres?sslmode=disable`;
}

/** Runs each statement on its own: CREATE DATABASE refuses to share an implicit transaction. */
async function run(url: string, ...statements: string[]): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    for (const sql of statements) await client.query(sql);
  } finally {
    await client.end();
  }
}

export default async function setup(project: SetupProject): Promise<() => Promise<void>> {
  try {
    await getContainerRuntimeClient();
  } catch {
    // A skipped database test would prove nothing, so the run fails, and says why in one line.
    throw new Error("Docker is not running: the API's database tests need it (ADR 0065).");
  }

  const container: StartedPostgreSqlContainer = await new PostgreSqlContainer(POSTGRES_IMAGE)
    .withPassword(throwaway())
    // In memory, as compose has it. The Postgres 18 image exits if anything is mounted at the old
    // /var/lib/postgresql/data, so the mount is its parent.
    .withTmpFs({ '/var/lib/postgresql': 'rw' })
    .start();

  try {
    const host = container.getHost();
    const port = container.getPort();
    const adminUrl = urlFor(host, port, container.getUsername(), container.getPassword());
    const ownerPassword = throwaway();
    const appPassword = throwaway();

    await run(adminUrl, readFileSync(bootstrap, 'utf8'));
    // The passwords and app_owner exist only here: bootstrap.sql sets no password, and
    // elsewhere the database's owner is the platform's (D2).
    await run(
      adminUrl,
      `ALTER ROLE app_api PASSWORD '${appPassword}'`,
      `CREATE ROLE app_owner LOGIN PASSWORD '${ownerPassword}'`,
      `CREATE DATABASE ${TEMPLATE_DATABASE} OWNER app_owner`,
    );

    const ownerUrl = urlFor(host, port, 'app_owner', ownerPassword);
    const lines: string[] = [];
    const code = await runMigrate({
      env: { MIGRATION_DATABASE_URL: ownerUrl.replace('/postgres?', `/${TEMPLATE_DATABASE}?`) },
      dir: migrations,
      log: (line) => lines.push(line),
    });
    // runMigrate's own lines, which never carry the connection string.
    if (code !== 0) throw new Error(`Migrating the template failed:\n${lines.join('\n')}`);

    // A clone fails while anyone is connected to its template. runMigrate has closed its own
    // connections; this makes sure no other is left.
    await run(
      adminUrl,
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TEMPLATE_DATABASE}'`,
    );

    project.provide('databaseServer', {
      adminUrl,
      ownerUrl,
      appUrl: urlFor(host, port, 'app_api', appPassword),
    });
  } catch (error) {
    await container.stop();
    throw error;
  }

  return async () => {
    await container.stop();
  };
}

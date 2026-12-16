import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Client } from 'pg';
import { getContainerRuntimeClient } from 'testcontainers';
import type { ProvidedContext } from 'vitest';
import { runMigrate } from '../../src/migrate.ts';
import { POSTGRES_IMAGE, TEMPLATE_DATABASE } from './server.ts';

// One Postgres container for the whole `api-db` run, and one migrated template that each test
// file clones (D5, BE-02). Every run proves the migrations apply from nothing, as a role that is
// not a superuser, which is what Neon gives us.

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
  } catch (error) {
    // A skipped database test would prove nothing, so the run fails, and says why in one line.
    // The cause keeps a bad DOCKER_HOST or a socket permission error apart from a stopped Docker.
    throw new Error("Docker is not running: the API's database tests need it (ADR 0065).", {
      cause: error,
    });
  }

  const container: StartedPostgreSqlContainer = await new PostgreSqlContainer(POSTGRES_IMAGE)
    .withPassword(throwaway())
    // In memory, as compose has it. The Postgres 18 image exits if anything is mounted at the old
    // /var/lib/postgresql/data, so the mount is its parent.
    .withTmpFs({ '/var/lib/postgresql': 'rw' })
    // Every file's pools share it: a dozen files at 10 connections each pass the default of 100.
    // Autovacuum is off: its ANALYZE of one table holds a snapshot that stops a test's own VACUUM
    // of another marking pages all-visible, and then the plan the test asserts changes.
    .withCommand(['postgres', '-c', 'max_connections=300', '-c', 'autovacuum=off'])
    .start();

  try {
    const host = container.getHost();
    const port = container.getPort();
    const adminUrl = urlFor(host, port, container.getUsername(), container.getPassword());
    const ownerPassword = throwaway();
    const appPassword = throwaway();
    const staffPassword = throwaway();

    // Twice, so its idempotence is executed on every run and not only read.
    const bootstrapSql = readFileSync(bootstrap, 'utf8');
    await run(adminUrl, bootstrapSql);
    await run(adminUrl, bootstrapSql);
    // The passwords and app_owner exist only here: bootstrap.sql sets no password, and
    // elsewhere the database's owner is the platform's (D2).
    await run(
      adminUrl,
      `ALTER ROLE app_api PASSWORD '${appPassword}'`,
      `ALTER ROLE app_admin PASSWORD '${staffPassword}'`,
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
      staffUrl: urlFor(host, port, 'app_admin', staffPassword),
      containerId: container.getId(),
    });
  } catch (error) {
    // A failing stop must not replace the setup's own error.
    await container.stop().catch(() => undefined);
    throw error;
  }

  return async () => {
    await container.stop();
  };
}

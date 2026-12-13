// `pnpm --filter @repo/api seed [--players <n>] [--allow-host <host>]`: deterministic rows for
// local work, written as the application's role through DATABASE_URL (D6, BE-02), so a seed
// needs no grant the API lacks. Publishing the example content is the admin role's, through
// ADMIN_DATABASE_URL (ADR 0111). A later ticket adds its seeder to SEEDERS.
import { createDb, type Db } from '../src/db/client.ts';
import { errorLogFields } from '../src/db/errors.ts';
import { createAdminPool, createPools } from '../src/db/pool.ts';
import { ConfigError, readAdminDatabaseUrl, readDatabaseUrl } from '../src/env.ts';
import { createLogger } from '../src/observability/log.ts';
import { seedContent } from './content.ts';
import { seedPlayers } from './players.ts';

export interface SeedArgs {
  readonly players: number;
  /** A host other than a local one that this run may write to, named exactly. */
  readonly allowHost: string | undefined;
}

const DEFAULT_PLAYERS = 20;
const MAX_PLAYERS = 1_000_000;

/**
 * The seed's arguments. A refusal throws `ConfigError` naming the flag; it never repeats what
 * was typed, which could be a pasted connection string.
 */
export function parseSeedArgs(argv: readonly string[]): SeedArgs {
  let players: number | undefined;
  let allowHost: string | undefined;
  // pnpm passes a separating `--` through to the script on some versions.
  const args = argv.filter((arg) => arg !== '--');
  for (let i = 0; i < args.length; i += 2) {
    const [flag, value] = [args[i], args[i + 1]];
    if (flag === '--players') {
      if (players !== undefined) throw new ConfigError('--players is given twice.');
      if (value === undefined || !/^\d{1,7}$/.test(value) || Number(value) > MAX_PLAYERS) {
        throw new ConfigError('--players must be a whole number from 0 to 1000000.');
      }
      players = Number(value);
    } else if (flag === '--allow-host') {
      if (allowHost !== undefined) throw new ConfigError('--allow-host is given twice.');
      if (value === undefined || value === '' || value.startsWith('--')) {
        throw new ConfigError('--allow-host needs the host name it allows.');
      }
      allowHost = value;
    } else {
      throw new ConfigError('The seed takes only --players <n> and --allow-host <host>.');
    }
  }
  return { players: players ?? DEFAULT_PLAYERS, allowHost };
}

/** Hosts the seed writes to without being told: a developer's machine or the compose service. */
const LOCAL_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '::1', 'postgres']);

/** A host as pg reads it from the URL: without IPv6 brackets, percent-decoded. */
function decodedHost(hostname: string): string | undefined {
  try {
    return decodeURIComponent(hostname.replace(/^\[(.*)\]$/, '$1'));
  } catch {
    return undefined;
  }
}

/**
 * Refuses a `DATABASE_URL` whose host is not local, unless `allowHost` names it exactly, so a
 * seed cannot fill a shared database by a mistyped variable. pg takes a `host` query parameter
 * over the URL's own host, so every host the URL names is checked. A local name is matched in any
 * case, as the resolver does. The refusal names no part of the URL, which can hold a password.
 */
export function checkSeedHost(databaseUrl: string, allowHost: string | undefined): void {
  const url = new URL(databaseUrl);
  const hosts = [decodedHost(url.hostname), ...url.searchParams.getAll('host')];
  for (const host of hosts) {
    const local = host !== undefined && LOCAL_HOSTS.has(host.toLowerCase());
    if (!local && (host === undefined || host !== allowHost)) {
      throw new ConfigError(
        'DATABASE_URL or ADMIN_DATABASE_URL names a host that is not localhost, 127.0.0.1, ::1 or postgres. ' +
          'Name it with --allow-host <host> to seed it.',
      );
    }
  }
}

interface Seeder {
  /** The table it fills, for the log line. */
  readonly table: string;
  /** Writes its rows and returns how many were new. */
  run(db: Db, args: SeedArgs, adminDb: Db): Promise<number>;
}

/** Run in order: a table's seeder after those of the tables it references. */
const SEEDERS: readonly Seeder[] = [
  { table: 'players', run: (db, args) => seedPlayers(db, args.players) },
  { table: 'content_versions', run: (db, _args, adminDb) => seedContent(db, adminDb) },
];

/**
 * Seeds every table and returns the process's exit code. A line never holds the URL or an
 * error's message (CS-26): a refusal prints its own text, a failure the error's name and SQLSTATE.
 */
export async function runSeed(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
  print: (line: string) => void,
): Promise<number> {
  let args: SeedArgs;
  let databaseUrl: string;
  let adminUrl: string;
  try {
    args = parseSeedArgs(argv);
    databaseUrl = readDatabaseUrl(env);
    checkSeedHost(databaseUrl, args.allowHost);
    adminUrl = readAdminDatabaseUrl(env);
    checkSeedHost(adminUrl, args.allowHost);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    print(error.message);
    return 1;
  }
  const logger = createLogger(print, Date.now);
  const pools = createPools(databaseUrl, logger);
  const adminPool = createAdminPool(adminUrl, logger);
  try {
    const db = createDb(pools.main);
    const adminDb = createDb(adminPool);
    for (const seeder of SEEDERS) {
      logger.info('seeded', { table: seeder.table, added: await seeder.run(db, args, adminDb) });
    }
    return 0;
  } catch (error) {
    logger.error('seed failed', {
      ...errorLogFields(error),
    });
    return 1;
  } finally {
    await Promise.all([pools.end(), adminPool.end()]);
  }
}

if (import.meta.main) {
  process.exitCode = await runSeed(process.argv.slice(2), process.env, (line) => {
    console.log(line);
  });
}

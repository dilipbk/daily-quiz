// Settings come from the environment (roadmap §2 rule 6). A value the process can't use stops it
// at once, with a message that names the variable and never prints the value (SEC-01).
import type { R2Settings } from './content/index.ts';

export class ConfigError extends Error {
  override name = 'ConfigError';
}

const DEFAULT_PORT = 3000;
const MAX_PORT = 65_535;

/** The port to listen on: `PORT`, or 3000 when it is unset. */
export function readPort(env: NodeJS.ProcessEnv): number {
  const value = env.PORT;
  if (value === undefined) return DEFAULT_PORT;
  if (/^[1-9]\d{0,4}$/.test(value) && Number(value) <= MAX_PORT) return Number(value);
  throw new ConfigError(`PORT must be a whole number from 1 to ${String(MAX_PORT)}.`);
}

/** The commit the image was built from (`GIT_COMMIT`), or `unknown` when the build passed none. */
export function readCommit(env: NodeJS.ProcessEnv): string {
  const value = env.GIT_COMMIT;
  if (value === undefined || value === '') return 'unknown';
  if (/^[0-9a-f]{7,40}$/.test(value)) return value;
  throw new ConfigError('GIT_COMMIT must be 7 to 40 lowercase hexadecimal characters, or unset.');
}

/**
 * A Postgres connection string from `name`, which must be set and a `postgres://` or
 * `postgresql://` URL with a host. `unsetHint` follows the "not set" message: which variable it
 * never falls back to. The one validation both connection strings share, so they cannot drift.
 */
function readPostgresUrl(env: NodeJS.ProcessEnv, name: string, unsetHint: string): string {
  const value = env[name];
  if (value === undefined || value === '') {
    throw new ConfigError(`${name} is not set. ${unsetHint}`);
  }
  const url = URL.parse(value);
  if (url === null || !['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname === '') {
    throw new ConfigError(`${name} must be a postgres:// or postgresql:// URL with a host.`);
  }
  return value;
}

/**
 * The migration role's connection string. It has a variable of its own so that the migration
 * role and the application's role stay apart (roadmap §7, ADR 0080); it never falls back to
 * `DATABASE_URL`. TLS is chosen by the URL's `sslmode`.
 */
export function readMigrationUrl(env: NodeJS.ProcessEnv): string {
  return readPostgresUrl(env, 'MIGRATION_DATABASE_URL', 'migrate never uses DATABASE_URL.');
}

/**
 * The URL parameters by which pg 8.23 (through pg-connection-string 2.14) would replace what the
 * pools set: it merges a URL's parameters over the pool's config, by these snake_case names only.
 * `options` carries any `-c` setting, the time zone and the role among them.
 */
const SESSION_PARAMETERS: readonly string[] = [
  'options',
  'statement_timeout',
  'query_timeout',
  'lock_timeout',
  'idle_in_transaction_session_timeout',
  'application_name',
];

/**
 * The application's connection string (`DATABASE_URL`): the role that holds only what migrations
 * grant it (D2, BE-02). It never falls back to `MIGRATION_DATABASE_URL`, so the API cannot run as
 * a role that can change the schema by accident. TLS is chosen by the URL's `sslmode`. It may not
 * carry a parameter that overrides the pools' session settings (`SESSION_PARAMETERS`).
 */
export function readDatabaseUrl(env: NodeJS.ProcessEnv): string {
  return readPoolUrl(env, 'DATABASE_URL');
}

function readPoolUrl(env: NodeJS.ProcessEnv, variable: string): string {
  const value = readPostgresUrl(env, variable, 'The API never uses MIGRATION_DATABASE_URL.');
  // readPostgresUrl has parsed it already. Names are decoded, and compared in any case.
  const names = [...new URL(value).searchParams.keys()].map((name) => name.toLowerCase());
  const parameter = SESSION_PARAMETERS.find((name) => names.includes(name));
  if (parameter !== undefined) {
    throw new ConfigError(
      `${variable} must not set ${parameter}: the API's pools set the session's time zone, timeouts and name themselves.`,
    );
  }
  return value;
}

/**
 * The admin role's connection string (`ADMIN_DATABASE_URL`, ADR 0111), held to `DATABASE_URL`'s
 * rules. The staff command and the seed need it; the API serves no admin endpoint without it.
 */
export function readAdminDatabaseUrl(env: NodeJS.ProcessEnv): string {
  return readPoolUrl(env, 'ADMIN_DATABASE_URL');
}

export interface AdminSettings {
  readonly databaseUrl: string;
  /** Where the console is served from: the only origin a staff write may come from. */
  readonly origin: string;
}

/** The admin console's settings, or `undefined` when it is off: `ADMIN_DATABASE_URL` is unset. */
export function readAdmin(env: NodeJS.ProcessEnv): AdminSettings | undefined {
  if (env.ADMIN_DATABASE_URL === undefined || env.ADMIN_DATABASE_URL === '') return undefined;
  const origin = env.ADMIN_ORIGIN ?? '';
  const parsed = URL.parse(origin);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsed?.hostname ?? '');
  if (
    parsed?.origin !== origin ||
    !(parsed.protocol === 'https:' || (parsed.protocol === 'http:' && loopback))
  ) {
    throw new ConfigError(
      'ADMIN_ORIGIN must be the https origin the API is reached at, such as https://api.example.com, when ADMIN_DATABASE_URL is set. Only a loopback host may use http.',
    );
  }
  return { databaseUrl: readAdminDatabaseUrl(env), origin };
}

/** The shortest key accepted: HMAC-SHA256's own block of security. */
const MIN_KEY_BYTES = 32;

/** A key from `name`: 32 random bytes or more, written as unpadded base64url. */
function readKey(env: NodeJS.ProcessEnv, name: string, unsetHint: string): Buffer {
  const value = env[name];
  if (value === undefined || value === '') {
    throw new ConfigError(`${name} is not set. ${unsetHint}`);
  }
  // Buffer's decoder skips what it can't read, so the text must be exactly what it would write.
  const key = Buffer.from(value, 'base64url');
  if (!/^[A-Za-z0-9_-]+$/.test(value) || key.toString('base64url') !== value) {
    throw new ConfigError(`${name} must be unpadded base64url.`);
  }
  if (key.length < MIN_KEY_BYTES) {
    throw new ConfigError(`${name} must decode to at least ${String(MIN_KEY_BYTES)} bytes.`);
  }
  return key;
}

/**
 * The limiter's hash key (`RATE_LIMIT_HASH_KEY`, ADR 0094), the same on every machine. Every key
 * the limiter stores is an HMAC under it, so the database never holds an address or a player id
 * as it is.
 */
export function readRateLimitHashKey(env: NodeJS.ProcessEnv): Buffer {
  return readKey(env, 'RATE_LIMIT_HASH_KEY', 'The API stores no rate limit key without it.');
}

/** What Better Auth signs with (`AUTH_SECRET`, ADR 0106), the same on every machine. */
export function readAuthSecret(env: NodeJS.ProcessEnv): string {
  return readKey(env, 'AUTH_SECRET', 'The API starts no session without it.').toString('base64url');
}

/** Forwarding headers a client can append to: never where the client's address is read from. */
const APPENDABLE_HEADERS: readonly string[] = ['x-forwarded-for', 'forwarded'];

/**
 * The header the proxy in front writes the client's address to (`CLIENT_IP_HEADER`), or
 * `undefined` when it is unset or empty and the limiter keys on the socket's address (ADR 0086).
 */
export function readClientIpHeader(env: NodeJS.ProcessEnv): string | undefined {
  const value = env.CLIENT_IP_HEADER;
  if (value === undefined || value === '') return undefined;
  if (!/^[A-Za-z][A-Za-z0-9-]{0,63}$/.test(value)) {
    throw new ConfigError(
      'CLIENT_IP_HEADER must be one header name: a letter, then up to 63 letters, digits or hyphens.',
    );
  }
  if (APPENDABLE_HEADERS.includes(value.toLowerCase())) {
    throw new ConfigError(
      'CLIENT_IP_HEADER must name a header the proxy writes itself. A client can append to the standard forwarding headers, so they are refused (ADR 0086).',
    );
  }
  return value;
}

/** Where an error report is filed (spec §21.2): staging's events never land in production's. */
const SENTRY_ENVIRONMENTS = ['development', 'preview', 'production'] as const;

export interface SentrySettings {
  readonly dsn: string;
  readonly environment: (typeof SENTRY_ENVIRONMENTS)[number];
}

/**
 * A DSN as Sentry shows it: `http(s)://<key>[:<secret>]@<host>[:<port>]/[<path>/]<project id>`.
 * No stricter than Sentry's own parser, which prints a DSN it can't read in full.
 */
const DSN_PATTERN =
  /^https?:\/\/\w+(?::\w*)?@(?:\[[\w:.%]+\]|[\w.-]+)(?::\d+)?\/(?:[\w.-]+\/)*\d+$/;

function isSentryEnvironment(value: string | undefined): value is SentrySettings['environment'] {
  return SENTRY_ENVIRONMENTS.some((environment) => environment === value);
}

/**
 * Error reporting's settings, or `null` when `SENTRY_DSN` is unset or empty: then reporting is
 * off and the SDK is never loaded (ADR 0087). With a DSN, `SENTRY_ENVIRONMENT` is required.
 */
export function readSentry(env: NodeJS.ProcessEnv): SentrySettings | null {
  const dsn = env.SENTRY_DSN;
  if (dsn === undefined || dsn === '') return null;
  if (!DSN_PATTERN.test(dsn) || URL.parse(dsn) === null) {
    throw new ConfigError(
      'SENTRY_DSN must be a DSN as Sentry shows it: an http:// or https:// URL with a key and a project id. Leave it empty to turn error reporting off.',
    );
  }
  const environment = env.SENTRY_ENVIRONMENT;
  if (!isSentryEnvironment(environment)) {
    throw new ConfigError(
      'SENTRY_ENVIRONMENT must be development, preview or production when SENTRY_DSN is set.',
    );
  }
  return { dsn, environment };
}

/** Where the media bucket is served from (`MEDIA_BASE_URL`): https, with no trailing slash. */
export function readMediaBaseUrl(env: NodeJS.ProcessEnv): string {
  const value = env.MEDIA_BASE_URL ?? '';
  if (!/^https:\/\/[^\s]+[^\s/]$/.test(value) || URL.parse(value) === null) {
    throw new ConfigError('MEDIA_BASE_URL must be an https:// address with no trailing slash.');
  }
  return value;
}

/** The media bucket's settings (ADR 0109). Every one is required by a command that reaches R2. */
export function readR2(env: NodeJS.ProcessEnv): R2Settings {
  const read = (name: string): string => {
    const value = env[name];
    if (value === undefined || value === '') throw new ConfigError(`${name} is not set.`);
    return value;
  };
  const endpoint = read('R2_ENDPOINT');
  if (!/^https:\/\/[a-z0-9.-]+$/.test(endpoint)) {
    throw new ConfigError('R2_ENDPOINT must be an https:// address with no path.');
  }
  return {
    endpoint,
    bucket: read('R2_BUCKET'),
    accessKeyId: read('R2_ACCESS_KEY_ID'),
    secretAccessKey: read('R2_SECRET_ACCESS_KEY'),
  };
}

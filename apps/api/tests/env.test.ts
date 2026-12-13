import { describe, expect, it } from 'vitest';
import {
  ConfigError,
  readClientIpHeader,
  readCommit,
  readAdmin,
  readDatabaseUrl,
  readMediaBaseUrl,
  readMigrationUrl,
  readPort,
  readAuthSecret,
  readRateLimitHashKey,
  readSentry,
} from '../src/env.ts';

// A setting the process can't use stops it at once, names the variable and never prints the
// value, which may be a connection string (SEC-01, roadmap §7).
function refusalOf(read: () => unknown): string {
  try {
    read();
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).message;
  }
  throw new Error('expected a ConfigError');
}

describe('PORT', () => {
  it('defaults to 3000 when unset', () => {
    expect(readPort({})).toBe(3000);
  });

  it('accepts a whole number from 1 to 65535', () => {
    expect(readPort({ PORT: '8080' })).toBe(8080);
    expect(readPort({ PORT: '1' })).toBe(1);
    expect(readPort({ PORT: '65535' })).toBe(65_535);
  });

  it.each(['', '0', '65536', '80.5', 'abc', ' 80', '1e3', '0x50', '08080'])(
    'refuses %j and names the variable, not the value',
    (value) => {
      const message = refusalOf(() => readPort({ PORT: value }));

      expect(message).toContain('PORT');
      if (value.trim() !== '') expect(message).not.toContain(value.trim());
    },
  );
});

describe('GIT_COMMIT', () => {
  it('is "unknown" when unset or empty', () => {
    expect(readCommit({})).toBe('unknown');
    expect(readCommit({ GIT_COMMIT: '' })).toBe('unknown');
  });

  it('accepts 7 to 40 lowercase hexadecimal characters', () => {
    expect(readCommit({ GIT_COMMIT: 'abc1234' })).toBe('abc1234');
    expect(readCommit({ GIT_COMMIT: 'a'.repeat(40) })).toBe('a'.repeat(40));
  });

  it.each(['ABC1234', 'abc123', 'a'.repeat(41), 'unknown', 'main', 'abc1234\n'])(
    'refuses %j and names the variable',
    (value) => {
      expect(refusalOf(() => readCommit({ GIT_COMMIT: value }))).toContain('GIT_COMMIT');
    },
  );
});

describe('MIGRATION_DATABASE_URL', () => {
  it('is required and never borrowed from DATABASE_URL', () => {
    const message = refusalOf(() =>
      readMigrationUrl({ DATABASE_URL: 'postgresql://app:do-not-print@db.example/app' }),
    );

    expect(message).toContain('MIGRATION_DATABASE_URL');
    expect(message).not.toContain('do-not-print');
    expect(refusalOf(() => readMigrationUrl({ MIGRATION_DATABASE_URL: '' }))).toContain(
      'MIGRATION_DATABASE_URL',
    );
  });

  it('returns a postgres URL unchanged', () => {
    for (const url of [
      'postgresql://migrator:do-not-print@db.example:5432/app?sslmode=verify-full',
      'postgres://migrator:do-not-print@postgres/app?sslmode=disable',
    ]) {
      expect(readMigrationUrl({ MIGRATION_DATABASE_URL: url })).toBe(url);
    }
  });

  it.each([
    'mysql://migrator:do-not-print@db.example/app',
    'do-not-print',
    'postgresql://migrator:do-not-print@/app',
  ])('refuses %j without printing it', (value) => {
    const message = refusalOf(() => readMigrationUrl({ MIGRATION_DATABASE_URL: value }));

    expect(message).toContain('MIGRATION_DATABASE_URL');
    expect(message).not.toContain('do-not-print');
  });
});

describe('DATABASE_URL', () => {
  it('is required and never borrowed from MIGRATION_DATABASE_URL', () => {
    const message = refusalOf(() =>
      readDatabaseUrl({ MIGRATION_DATABASE_URL: 'postgresql://owner:do-not-print@db.example/app' }),
    );

    expect(message).toContain('DATABASE_URL');
    expect(message).not.toContain('do-not-print');
  });

  it('refuses an empty value and names the variable', () => {
    expect(refusalOf(() => readDatabaseUrl({ DATABASE_URL: '' }))).toContain('DATABASE_URL');
  });

  it('returns a postgres URL unchanged', () => {
    for (const url of [
      'postgresql://app_api:do-not-print@db.example:5432/app?sslmode=verify-full',
      'postgres://app_api:do-not-print@postgres/app?sslmode=disable',
    ]) {
      expect(readDatabaseUrl({ DATABASE_URL: url })).toBe(url);
    }
  });

  it.each([
    'mysql://app_api:do-not-print@db.example/app',
    'do-not-print',
    'postgresql://app_api:do-not-print@/app',
  ])('refuses %j without printing it', (value) => {
    const message = refusalOf(() => readDatabaseUrl({ DATABASE_URL: value }));

    expect(message).toContain('DATABASE_URL');
    expect(message).not.toContain('do-not-print');
  });
});

describe("DATABASE_URL cannot override the pools' session settings (nit 8)", () => {
  // pg merges a URL's parameters over the pool's config, so one of these would unpin UTC, lift the
  // timeouts, or set a role (finding 4's second route). pg 8.23 reads them by these names only.
  const base = 'postgresql://app_api:do-not-print@db.example:5432/app';

  it.each([
    'options',
    'statement_timeout',
    'query_timeout',
    'lock_timeout',
    'idle_in_transaction_session_timeout',
    'application_name',
  ])('refuses %s, naming the variable and the parameter and never the value', (parameter) => {
    const message = refusalOf(() =>
      readDatabaseUrl({ DATABASE_URL: `${base}?sslmode=verify-full&${parameter}=do-not-print-0` }),
    );

    expect(message).toContain('DATABASE_URL');
    expect(message).toContain(parameter);
    expect(message).not.toContain('do-not-print');
    expect(message).not.toContain('db.example');
  });

  it("refuses the review's probe: a time zone and no statement timeout", () => {
    const probe = `${base}?options=-c%20TimeZone%3DAsia/Kathmandu&statement_timeout=0`;
    expect(refusalOf(() => readDatabaseUrl({ DATABASE_URL: probe }))).toContain('options');
  });

  it('refuses a parameter whose name is percent-encoded or in other case', () => {
    for (const query of ['statement%5Ftimeout=0', 'OPTIONS=-c%20role%3Dapp_owner']) {
      const message = refusalOf(() => readDatabaseUrl({ DATABASE_URL: `${base}?${query}` }));
      expect(message).toMatch(/statement_timeout|options/);
    }
  });

  it("accepts compose's, the README's and .env.example's URLs", () => {
    for (const url of [
      'postgresql://app_api:app-api-local-only@postgres:5432/app?sslmode=disable',
      'postgresql://app_api:password@127.0.0.1:5432/app?sslmode=disable',
      'postgresql://app_api:do-not-print@ep-x.eu-central-1.aws.neon.tech/app?sslmode=verify-full&channel_binding=require',
    ]) {
      expect(readDatabaseUrl({ DATABASE_URL: url })).toBe(url);
    }
  });

  it('leaves MIGRATION_DATABASE_URL alone: migrate sets its own session', () => {
    const url = `${base}?options=-c%20lock_timeout%3D5s`;
    expect(readMigrationUrl({ MIGRATION_DATABASE_URL: url })).toBe(url);
  });
});

describe('RATE_LIMIT_HASH_KEY', () => {
  // 32 random bytes, written as base64url, as the deploy guide makes one.
  const key = Buffer.from(Array.from({ length: 32 }, (_, i) => i * 7 + 1));
  const written = key.toString('base64url');

  it('is required: the limiter stores no key without it', () => {
    expect(refusalOf(() => readRateLimitHashKey({}))).toContain('RATE_LIMIT_HASH_KEY');
    expect(refusalOf(() => readRateLimitHashKey({ RATE_LIMIT_HASH_KEY: '' }))).toContain(
      'RATE_LIMIT_HASH_KEY',
    );
  });

  it('returns the decoded bytes of a base64url key of 32 bytes or more', () => {
    expect(readRateLimitHashKey({ RATE_LIMIT_HASH_KEY: written })).toEqual(key);
    const longer = Buffer.alloc(48, 0xfb);
    expect(readRateLimitHashKey({ RATE_LIMIT_HASH_KEY: longer.toString('base64url') })).toEqual(
      longer,
    );
  });

  it.each([
    ['too short', Buffer.alloc(31, 0xab).toString('base64url')],
    ['base64 rather than base64url', Buffer.alloc(32, 0xfb).toString('base64')],
    ['padded', `${Buffer.alloc(32, 1).toString('base64url')}=`],
    ['not base64url at all', `${'do-not-print'.repeat(4)}!`],
    ['with a space', ` ${Buffer.alloc(32, 1).toString('base64url')}`],
  ])('refuses a key %s without printing it', (_, value) => {
    const message = refusalOf(() => readRateLimitHashKey({ RATE_LIMIT_HASH_KEY: value }));

    expect(message).toContain('RATE_LIMIT_HASH_KEY');
    expect(message).not.toContain(value.trim());
  });
});

describe('AUTH_SECRET', () => {
  const written = Buffer.alloc(32, 0x4c).toString('base64url');

  it('is required: no session is signed without it', () => {
    expect(refusalOf(() => readAuthSecret({}))).toContain('AUTH_SECRET');
  });

  it('returns a base64url secret of 32 bytes or more as written', () => {
    expect(readAuthSecret({ AUTH_SECRET: written })).toBe(written);
  });

  it('refuses a short secret without printing it', () => {
    const value = Buffer.alloc(31, 0xab).toString('base64url');
    const message = refusalOf(() => readAuthSecret({ AUTH_SECRET: value }));

    expect(message).toContain('AUTH_SECRET');
    expect(message).not.toContain(value);
  });
});

describe('CLIENT_IP_HEADER', () => {
  it("is undefined when unset: the limiter keys on the socket's address", () => {
    expect(readClientIpHeader({})).toBeUndefined();
  });

  // As `.env.example` carries it, and as compose's `${CLIENT_IP_HEADER:-}` passes an unset one.
  it('is undefined when empty, as if unset', () => {
    expect(readClientIpHeader({ CLIENT_IP_HEADER: '' })).toBeUndefined();
  });

  it('accepts a header name', () => {
    for (const name of [
      'Fly-Client-IP',
      'CF-Connecting-IP',
      'x-real-ip',
      'A',
      `A${'b'.repeat(63)}`,
    ]) {
      expect(readClientIpHeader({ CLIENT_IP_HEADER: name })).toBe(name);
    }
  });

  it.each([
    'x forwarded',
    'a:b',
    ' ',
    ' Fly-Client-IP',
    '1-Client-IP',
    '-Client-IP',
    'Fly_Client_IP',
    `A${'b'.repeat(64)}`,
    'Fly-Client-IP\n',
  ])('refuses %j, and the message names the variable, not the value', (value) => {
    const message = refusalOf(() => readClientIpHeader({ CLIENT_IP_HEADER: value }));

    expect(message).toContain('CLIENT_IP_HEADER');
    if (value.trim() !== '') expect(message).not.toContain(value.trim());
  });

  // A client can append to these, so trusting one would let it mint a bucket per request.
  it.each([
    'X-Forwarded-For',
    'x-forwarded-for',
    'X-FORWARDED-FOR',
    'Forwarded',
    'forwarded',
    'FORWARDED',
  ])('refuses %j in any case, and the message names the variable, not the value', (value) => {
    const message = refusalOf(() => readClientIpHeader({ CLIENT_IP_HEADER: value }));

    expect(message).toContain('CLIENT_IP_HEADER');
    expect(message.toLowerCase()).not.toContain(value.toLowerCase());
  });
});

// Error reporting is off unless SENTRY_DSN is set; with it, the environment is required, so a
// staging event is never filed as production (ADR 0087, spec §21.2).
describe('SENTRY_DSN and SENTRY_ENVIRONMENT', () => {
  const dsn = 'https://public@o0.ingest.example.invalid/1';

  it('SENTRY_DSN unset or empty is off', () => {
    expect(readSentry({})).toBeNull();
    expect(readSentry({ SENTRY_DSN: '' })).toBeNull();
    // Without a DSN the environment is not read, so an empty one in `.env.example` is fine.
    expect(readSentry({ SENTRY_DSN: '', SENTRY_ENVIRONMENT: 'staging' })).toBeNull();
  });

  it('a DSN needs SENTRY_ENVIRONMENT, one of development, preview, production', () => {
    for (const environment of ['development', 'preview', 'production'] as const) {
      expect(readSentry({ SENTRY_DSN: dsn, SENTRY_ENVIRONMENT: environment })).toEqual({
        dsn,
        environment,
      });
    }
    for (const environment of [undefined, '', 'staging', 'Production', ' production', 'prod']) {
      const message = refusalOf(() =>
        readSentry({ SENTRY_DSN: dsn, SENTRY_ENVIRONMENT: environment }),
      );

      expect(message).toContain('SENTRY_ENVIRONMENT');
      expect(message).not.toContain('o0.ingest.example.invalid');
    }
  });

  it('accepts the DSNs Sentry shows, and the smoke test fake', () => {
    for (const value of [
      dsn,
      'http://smoke@127.0.0.1:9/1',
      'https://0123abcdef@o42.ingest.example.invalid/4504',
      'https://public:secret@sentry.example.com/12',
      'https://public@sentry.example.com/prefix/path/12',
      'https://public@[2001:db8::1]:8443/3',
    ]) {
      expect(readSentry({ SENTRY_DSN: value, SENTRY_ENVIRONMENT: 'preview' })?.dsn).toBe(value);
    }
  });

  // Sentry's own parser prints a DSN it can't read, so each of these must stop the process first.
  it.each([
    'do-not-print',
    'https://do-not-print@o0.ingest.example.invalid/1',
    'ftp://doNotPrint@o0.ingest.example.invalid/1',
    'https://o0.ingest.example.invalid/1',
    'https://:doNotPrint@o0.ingest.example.invalid/1',
    'https://doNotPrint@o0.ingest.example.invalid',
    'https://doNotPrint@o0.ingest.example.invalid/',
    'https://doNotPrint@o0.ingest.example.invalid/project',
    'https://doNotPrint@o0.ingest.example.invalid/1?x=1',
    'https://doNotPrint@o0.ingest.example.invalid/1#x',
    'https://doNotPrint@o0.ingest.example.invalid:99999/1',
    ' https://doNotPrint@o0.ingest.example.invalid/1',
    'https://doNotPrint@o0.ingest.example.invalid/1\n',
    'https://doNotPrint@/1',
  ])(
    'a DSN that is not an http(s) URL with a key and a project id is refused, naming the variable and never printing the value: %j',
    (value) => {
      const message = refusalOf(() =>
        readSentry({ SENTRY_DSN: value, SENTRY_ENVIRONMENT: 'production' }),
      );

      expect(message).toContain('SENTRY_DSN');
      expect(message).not.toMatch(/do-?not-?print/i);
      expect(message).not.toContain('o0.ingest');
    },
  );
});

describe('ADMIN_DATABASE_URL and ADMIN_ORIGIN (ADR 0111)', () => {
  const url = 'postgresql://app_admin:pw@db.example.com/app';

  it('the admin console is off when ADMIN_DATABASE_URL is unset or empty', () => {
    expect(readAdmin({})).toBeUndefined();
    expect(readAdmin({ ADMIN_DATABASE_URL: '', ADMIN_ORIGIN: 'https://api.example.com' })).toBe(
      undefined,
    );
  });

  it('reads the pair', () => {
    expect(readAdmin({ ADMIN_DATABASE_URL: url, ADMIN_ORIGIN: 'http://127.0.0.1:3000' })).toEqual({
      databaseUrl: url,
      origin: 'http://127.0.0.1:3000',
    });
  });

  it.each([
    undefined,
    '',
    'api.example.com',
    'https://api.example.com/',
    'https://api.example.com/admin',
    'ftp://api.example.com',
    'http://api.example.com',
  ])('refuses ADMIN_ORIGIN %j: it must be an origin exactly, as a browser sends one', (origin) => {
    const refusal = refusalOf(() => readAdmin({ ADMIN_DATABASE_URL: url, ADMIN_ORIGIN: origin }));
    expect(refusal).toContain('ADMIN_ORIGIN');
  });

  it('holds ADMIN_DATABASE_URL to DATABASE_URL’s rules and never prints it', () => {
    const refusal = refusalOf(() =>
      readAdmin({
        ADMIN_DATABASE_URL: `${url}?options=-c%20role%3Dapp_owner`,
        ADMIN_ORIGIN: 'https://api.example.com',
      }),
    );
    expect(refusal).toContain('ADMIN_DATABASE_URL must not set options');
    expect(refusal).not.toContain('pw');
  });
});

describe('MEDIA_BASE_URL', () => {
  it('is an https address with no trailing slash', () => {
    expect(readMediaBaseUrl({ MEDIA_BASE_URL: 'https://media.example.com' })).toBe(
      'https://media.example.com',
    );
    for (const value of [undefined, 'http://media.example.com', 'https://media.example.com/']) {
      expect(refusalOf(() => readMediaBaseUrl({ MEDIA_BASE_URL: value }))).toContain(
        'MEDIA_BASE_URL',
      );
    }
  });
});

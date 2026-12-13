import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkSeedHost, parseSeedArgs } from '../seed/run.ts';
import { ConfigError } from '../src/env.ts';

// The seed's arguments and its host rule, as pure functions (D6, BE-02), and a failed run, which
// needs no database. The runs that write are in seed.db.test.ts.

/** The refusal `run` throws, which must be a ConfigError naming `flag`. */
function refusal(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as Error).message;
  }
  throw new Error('expected a refusal');
}

describe('the seed arguments', () => {
  it('seed 20 players and allow no other host when given nothing', () => {
    expect(parseSeedArgs([])).toEqual({ players: 20, allowHost: undefined });
  });

  it('--players takes a whole number from 0 to 1,000,000', () => {
    expect(parseSeedArgs(['--players', '0']).players).toBe(0);
    expect(parseSeedArgs(['--players', '7']).players).toBe(7);
    expect(parseSeedArgs(['--players', '1000000']).players).toBe(1_000_000);
    // pnpm may pass its separator through.
    expect(parseSeedArgs(['--', '--players', '3']).players).toBe(3);
  });

  it('--players refuses anything else, naming the flag', () => {
    for (const value of ['-1', '1000001', '1.5', '1e3', 'abc', '', ' 5', '５']) {
      expect(
        refusal(() => parseSeedArgs(['--players', value])),
        value,
      ).toContain('--players');
    }
    expect(refusal(() => parseSeedArgs(['--players']))).toContain('--players');
    expect(refusal(() => parseSeedArgs(['--players', '1', '--players', '2']))).toContain(
      '--players',
    );
  });

  it('--allow-host takes the host it names', () => {
    expect(parseSeedArgs(['--allow-host', 'db.test', '--players', '2'])).toEqual({
      players: 2,
      allowHost: 'db.test',
    });
    expect(refusal(() => parseSeedArgs(['--allow-host']))).toContain('--allow-host');
    expect(refusal(() => parseSeedArgs(['--allow-host', '--players', '2']))).toContain(
      '--allow-host',
    );
  });

  it('an unknown argument is refused without repeating it', () => {
    const pasted = 'postgres://app:do-not-print@db.example.com/app';
    const message = refusal(() => parseSeedArgs([pasted]));
    expect(message).toContain('--players');
    expect(message).not.toContain('do-not-print');
  });
});

describe('the seed host rule', () => {
  it('a local host passes', () => {
    for (const host of [
      'localhost',
      '127.0.0.1',
      '[::1]',
      'postgres',
      'LOCALHOST',
      'local%68ost',
    ]) {
      expect(() => {
        checkSeedHost(`postgres://app_api:pw@${host}:5432/app`, undefined);
      }, host).not.toThrow();
    }
  });

  it('another host is refused, naming --allow-host and no part of the URL', () => {
    const url = 'postgres://seed-user:do-not-print-pw@db.example.com:6543/prod_db';
    const message = refusal(() => {
      checkSeedHost(url, undefined);
    });
    expect(message).toContain('--allow-host');
    for (const part of ['seed-user', 'do-not-print-pw', 'db.example.com', '6543', 'prod_db']) {
      expect(message).not.toContain(part);
    }
  });

  it('another host passes when --allow-host names it exactly', () => {
    expect(() => {
      checkSeedHost('postgres://app@db.example.com/app', 'db.example.com');
    }).not.toThrow();
    for (const allowed of ['example.com', 'db.example', 'DB.example.com.']) {
      expect(() => {
        checkSeedHost('postgres://app@db.example.com/app', allowed);
      }, allowed).toThrow(ConfigError);
    }
  });

  it('a host is read as pg reads it, percent-decoded', () => {
    expect(() => {
      checkSeedHost('postgres://app@db%2Eexample.com/app', 'db.example.com');
    }).not.toThrow();
    expect(() => {
      checkSeedHost('postgres://app@db%2Eexample.com/app', undefined);
    }).toThrow(ConfigError);
    expect(() => {
      checkSeedHost('postgres://app@bad%E0name/app', 'bad%E0name');
    }).toThrow(ConfigError);
  });

  it('a host query parameter, which pg prefers to the URL host, is held to the rule too', () => {
    expect(() => {
      checkSeedHost('postgres://app@localhost/app?host=db.example.com', undefined);
    }).toThrow(ConfigError);
    expect(() => {
      checkSeedHost('postgres://app@localhost/app?host=db.example.com', 'db.example.com');
    }).not.toThrow();
  });
});

describe('a failed seed', () => {
  it('a failed seed prints no message and no part of the URL', () => {
    // Port 1 refuses the connection, so the query fails with Drizzle's message, which holds the
    // statement and its parameters, over the driver's error, which names the address it tried.
    const run = spawnSync(
      process.execPath,
      [fileURLToPath(new URL('../seed/run.ts', import.meta.url))],
      {
        env: {
          DATABASE_URL: 'postgres://u:pw@localhost:1/db',
          ADMIN_DATABASE_URL: 'postgres://u:pw@localhost:1/db',
        },
        encoding: 'utf8',
        timeout: 30_000,
      },
    );
    const output = run.stdout + run.stderr;
    expect(run.status).toBe(1);
    const lines = output
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(lines.map((line) => line.msg)).toContain('seed failed');
    for (const part of [
      'pw',
      'localhost',
      'Failed query',
      'INSERT',
      'params',
      'ECONNREFUSED',
      '127.0.0.1',
    ]) {
      expect(output, part).not.toContain(part);
    }
  });
});

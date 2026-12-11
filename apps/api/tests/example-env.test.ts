import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// `.env.example` is copied into real environments, so it ships no key anyone could keep using,
// and compose's throwaway key lives in compose.yaml alone (SEC-01, ADR 0094).
const root = fileURLToPath(new URL('../../../', import.meta.url));
const COMPOSE = 'apps/api/compose.yaml';

function compose(): string {
  return readFileSync(`${root}${COMPOSE}`, 'utf8');
}

function exampleValue(name: string): string | undefined {
  const text = readFileSync(`${root}.env.example`, 'utf8');
  const line = text.split('\n').find((candidate) => candidate.startsWith(`${name}=`));
  return line?.slice(name.length + 1);
}

describe('.env.example', () => {
  it('leaves RATE_LIMIT_HASH_KEY empty', () => {
    expect(exampleValue('RATE_LIMIT_HASH_KEY')).toBe('');
  });

  it("holds compose's hash key nowhere but compose.yaml", () => {
    const key = /RATE_LIMIT_HASH_KEY: (\S+)/u.exec(compose())?.[1];
    expect(key).toBeDefined();
    const files = execFileSync('git', ['grep', '-l', '-F', '-e', key ?? '', '--', '.'], {
      cwd: root,
      encoding: 'utf8',
    })
      .split('\n')
      .filter((file) => file !== '');
    expect(files).toEqual([COMPOSE]);
  });

  it('names the owner role for migrate, never the superuser (ADR 0080)', () => {
    const url = new URL(exampleValue('MIGRATION_DATABASE_URL') ?? '');
    expect(url.username).toBe('app_owner');
    expect(compose()).not.toContain(`app_owner:${url.password}@`);
  });
});

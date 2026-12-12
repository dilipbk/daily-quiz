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
  it.each(['RATE_LIMIT_HASH_KEY', 'AUTH_SECRET'])('leaves %s empty', (name) => {
    expect(exampleValue(name)).toBe('');
  });

  it.each(['RATE_LIMIT_HASH_KEY', 'AUTH_SECRET'])(
    "holds compose's %s nowhere but compose.yaml",
    (name) => {
      const key = new RegExp(`${name}: (\\S+)`, 'u').exec(compose())?.[1];
      expect(key).toBeDefined();
      const files = execFileSync('git', ['grep', '-l', '-F', '-e', key ?? '', '--', '.'], {
        cwd: root,
        encoding: 'utf8',
      })
        .split('\n')
        .filter((file) => file !== '');
      expect(files).toEqual([COMPOSE]);
    },
  );

  it('names the owner role for migrate, never the superuser (ADR 0080)', () => {
    const url = new URL(exampleValue('MIGRATION_DATABASE_URL') ?? '');
    expect(url.username).toBe('app_owner');
    expect(compose()).not.toContain(`app_owner:${url.password}@`);
  });
});

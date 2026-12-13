// `pnpm --filter @repo/api media:probe`: writes one object to the media bucket and reads it back,
// to prove the R2 settings on the day a bucket exists (ADR 0109). Tests never reach a bucket.
import { r2MediaStore } from '../src/content/index.ts';
import { ConfigError, readR2 } from '../src/env.ts';

try {
  const store = r2MediaStore(readR2(process.env));
  const key = `probe/${String(Date.now())}`;
  await store.put(key, new TextEncoder().encode('probe'), 'text/plain');
  const read = await store.get(key);
  const ok = read !== undefined && new TextDecoder().decode(read) === 'probe';
  console.log(ok ? `ok: wrote and read ${key}` : `failed: ${key} did not read back`);
  process.exitCode = ok ? 0 : 1;
} catch (error) {
  // A ConfigError names a setting; any other failure prints its name alone (CS-26).
  console.log(
    error instanceof ConfigError
      ? error.message
      : `failed: ${error instanceof Error ? error.name : 'unknown'}`,
  );
  process.exitCode = 1;
}

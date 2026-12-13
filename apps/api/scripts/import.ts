// `pnpm --filter @repo/api content:import [root]`: stores the ready questions and quizzes of a
// content folder (the repository's `content/` when none is named) as new versions, through
// DATABASE_URL as the application's role. Nothing it stores is published: that takes a reviewer.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadContentFolder } from '@repo/content-tools/node';
import { parseLocalDate } from '@repo/game-rules';
import { ContentRefusal, importBank } from '../src/content/index.ts';
import { createDb } from '../src/db/client.ts';
import { errorLogFields } from '../src/db/errors.ts';
import { createPools } from '../src/db/pool.ts';
import { ConfigError, readDatabaseUrl } from '../src/env.ts';
import { createLogger } from '../src/observability/log.ts';

const REPOSITORY_CONTENT = fileURLToPath(new URL('../../../content', import.meta.url));

/** Imports the folder and returns the exit code. A line never holds the URL (CS-26). */
export async function runImport(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
  print: (line: string) => void,
): Promise<number> {
  const [root = REPOSITORY_CONTENT] = argv.filter((arg) => arg !== '--');
  let databaseUrl: string;
  try {
    databaseUrl = readDatabaseUrl(env);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    print(error.message);
    return 1;
  }
  const logger = createLogger(print, Date.now);
  const pools = createPools(databaseUrl, logger);
  try {
    const folder = await loadContentFolder(root);
    const today = parseLocalDate(new Date().toISOString().slice(0, 10));
    const { added, unchanged, refused } = await importBank(createDb(pools.main), folder, today);
    for (const { path, level } of refused) print(`refused ${path}: it is ${level}, not ready`);
    print(
      `imported ${String(added.length)}, unchanged ${String(unchanged)}, refused ${String(refused.length)}`,
    );
    return 0;
  } catch (error) {
    if (error instanceof ContentRefusal) print(error.message);
    else logger.error('import failed', { ...errorLogFields(error) });
    return 1;
  } finally {
    await pools.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await runImport(process.argv.slice(2), process.env, console.log);
}

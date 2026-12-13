import { fileURLToPath } from 'node:url';
import { loadContentFolder } from '@repo/content-tools/node';
import { parseLocalDate } from '@repo/game-rules';
import {
  importBank,
  memoryMediaStore,
  publishQuestion,
  publishQuiz,
} from '../src/content/index.ts';
import type { Db } from '../src/db/client.ts';

/**
 * Imports the repository's example content and publishes each version it added, as the reviewer
 * `seed`, and returns how many that was. Safe to run again: an unchanged file adds nothing.
 */
export async function seedContent(db: Db): Promise<number> {
  const folder = await loadContentFolder(
    fileURLToPath(new URL('../../../content', import.meta.url)),
  );
  const today = parseLocalDate(new Date().toISOString().slice(0, 10));
  const { added } = await importBank(db, folder, today);
  // No example that is ready holds an image, so nothing here reaches a bucket.
  const deps = { db, media: memoryMediaStore(), mediaBaseUrl: 'https://media.invalid' };
  // Questions first: a quiz pins the versions its questions are published at.
  // shortcut: a version left unpublished by a failed run stays so, reset the database if one fails.
  for (const kind of ['question', 'quiz'] as const) {
    for (const { id, version } of added.filter((item) => item.kind === kind)) {
      await (kind === 'quiz' ? publishQuiz : publishQuestion)(deps, {
        id,
        version,
        reviewer: 'seed',
      });
    }
  }
  return added.length;
}

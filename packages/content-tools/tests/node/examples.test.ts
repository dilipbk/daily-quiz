import { join } from 'node:path';
import { parseLocalDate } from '@repo/game-rules';
import { describe, expect, it } from 'vitest';
import { buildEngineQuestion, readYaml, validateQuestion } from '../../src/index.ts';
import { loadContentFolder } from '../../src/node/index.ts';

// Done-when 4 (EG-33) on the committed examples: what the build hands the engine for a typed
// question always carries the author's typo allowance, never the engine's own default.

const contentRoot = join(import.meta.dirname, '..', '..', '..', '..', 'content');
const today = parseLocalDate('2026-12-01');

describe('the examples under content/', () => {
  it('every typed key built from content/ has maxTypos', async () => {
    const { files } = await loadContentFolder(contentRoot);
    const questions = files.filter((file) => file.kind === 'question');
    expect(questions.length).toBeGreaterThan(0);

    let typed = 0;
    for (const source of questions) {
      const { file } = validateQuestion(readYaml(source.text).value, { today });
      if (file === undefined) throw new Error(`${source.path} should be a valid question`);
      const built = buildEngineQuestion(file);
      if (built.type !== 'type_answer') continue;
      typed += 1;
      expect(Object.hasOwn(built.key, 'maxTypos'), source.path).toBe(true);
    }
    expect(typed).toBeGreaterThan(0);
  });
});

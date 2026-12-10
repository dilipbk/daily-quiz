import { join } from 'node:path';
import { publishedQuestionSchema } from '@repo/contracts';
import { parseLocalDate } from '@repo/game-rules';
import { correct, gradeAnswer, incorrect, mvpRegistry, specMvpTunables } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import { buildEngineQuestion, readYaml, validateQuestion } from '../../src/index.ts';
import type { QuestionFile } from '../../src/index.ts';
import { loadContentFolder } from '../../src/node/index.ts';

// Done-when 4 (EG-33) on the committed examples: what the build hands the engine for a typed
// question always carries the author's typo allowance, never the engine's own default.

const contentRoot = join(import.meta.dirname, '..', '..', '..', '..', 'content');
const today = parseLocalDate('2026-12-01');

/** The question file at `path` under content/, validated. */
async function exampleAt(path: string): Promise<QuestionFile> {
  const { files } = await loadContentFolder(contentRoot);
  const source = files.find((file) => file.path === path);
  if (source === undefined) throw new Error(`no example at ${path}`);
  const { file } = validateQuestion(readYaml(source.text).value, { today });
  if (file === undefined) throw new Error(`${path} should be a valid question`);
  return file;
}

/** The typed question as built for the engine, and a grader for it with any key. */
function builtTyped(file: QuestionFile) {
  const built = buildEngineQuestion(file);
  if (built.type !== 'type_answer') throw new Error(`${file.id} should be a typed question`);
  const grade = (key: object, text: string) =>
    gradeAnswer(
      mvpRegistry,
      { ...built, key },
      { type: 'type_answer', response: { text } },
      { locale: file.locale, tunables: specMvpTunables },
    );
  return { key: built.key, grade };
}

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

  it("QT-03: every question built from content/ parses as contracts' publishedQuestionSchema", async () => {
    const { files } = await loadContentFolder(contentRoot);
    const questions = files.filter((file) => file.kind === 'question');
    expect(questions.length).toBeGreaterThan(0);

    for (const source of questions) {
      const { file } = validateQuestion(readYaml(source.text).value, { today });
      if (file === undefined) throw new Error(`${source.path} should be a valid question`);
      const parsed = publishedQuestionSchema.safeParse(buildEngineQuestion(file));
      expect(parsed.error?.issues, source.path).toBeUndefined();
    }
  });

  it('a typed example with no maxTypos builds as exact: one typo grades incorrect (EG-33, item 15)', async () => {
    const file = await exampleAt('questions/science/example-molten-rock-below-ground.yaml');
    if (file.question.type !== 'type_answer') throw new Error('expected a typed question');
    expect(Object.hasOwn(file.question.key, 'maxTypos')).toBe(false);

    const { key, grade } = builtTyped(file);
    expect(Object.hasOwn(key, 'maxTypos')).toBe(true);
    expect(key.maxTypos).toBe(0);
    expect(grade(key, 'Magma')).toEqual(correct());
    expect(grade(key, 'Magna')).toEqual(incorrect());

    // The engine's own default forgives that typo: the 0 the build writes is what changes the grade.
    const engineDefault = Object.fromEntries(
      Object.entries(key).filter(([name]) => name !== 'maxTypos'),
    );
    expect(grade(engineDefault, 'Magna')).toEqual(correct());
  });

  it('the example with maxTypos: 1 keeps it, and forgives one typo', async () => {
    const file = await exampleAt('questions/science/example-how-plants-make-sugar.yaml');
    const { key, grade } = builtTyped(file);
    expect(key.maxTypos).toBe(1);
    expect(grade(key, 'Photosynthesys')).toEqual(correct());
  });
});

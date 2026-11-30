import {
  gradeAnswer,
  incorrect,
  mvpRegistry,
  normalizeAnswerText,
  specMvpTunables,
} from '@repo/quiz-engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildEngineQuestion } from '../src/index.ts';
import { fileOf, typedDraft } from './typed-draft.ts';

// Done-when 4 as a property (EG-33): whatever the author writes, the built key holds their
// maxTypos or 0, and at 0 the engine forgives no single edit of the shown answer.

const letters = Array.from('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ');
const letter = fc.constantFrom(...letters);
const entry = fc.string({ unit: letter, minLength: 5, maxLength: 20 });

type Edit =
  | { kind: 'substitute' | 'insert'; at: number; letter: string }
  | { kind: 'delete' | 'swap'; at: number };

const edit: fc.Arbitrary<Edit> = fc.oneof(
  fc.record({
    kind: fc.constantFrom('substitute' as const, 'insert' as const),
    at: fc.nat(),
    letter,
  }),
  fc.record({ kind: fc.constantFrom('delete' as const, 'swap' as const), at: fc.nat() }),
);

/** `text` with one edit, at a position taken modulo its length. */
function applied(text: string, change: Edit): string {
  const at = change.at % text.length;
  switch (change.kind) {
    case 'substitute':
      return text.slice(0, at) + change.letter + text.slice(at + 1);
    case 'insert':
      return text.slice(0, at) + change.letter + text.slice(at);
    case 'delete':
      return text.slice(0, at) + text.slice(at + 1);
    case 'swap': {
      const first = Math.min(at, text.length - 2);
      return (
        text.slice(0, first) + text.charAt(first + 1) + text.charAt(first) + text.slice(first + 2)
      );
    }
  }
}

const normalize = (text: string) =>
  normalizeAnswerText(text, 'en', specMvpTunables.type_answer.articles);

describe('buildEngineQuestion: properties (EG-33)', () => {
  it("every built typed key holds the file's maxTypos or 0, and no single edit of a lone accepted entry grades correct at 0", () => {
    fc.assert(
      fc.property(
        fc.array(entry, { minLength: 1, maxLength: 3 }),
        fc.constantFrom(undefined, 0, 1, 2),
        edit,
        (accepted, maxTypos, change) => {
          const question = buildEngineQuestion(fileOf(typedDraft({ accepted, maxTypos })));
          if (question.type !== 'type_answer') throw new Error('expected a type_answer question');
          expect(Object.hasOwn(question.key, 'maxTypos')).toBe(true);
          expect(question.key.maxTypos).toBe(maxTypos ?? 0);
          if (question.key.maxTypos !== 0) return;

          const shown = accepted[0] ?? '';
          const typedText = applied(shown, change);
          // An edit that lands on an accepted entry, such as a change of case, is that entry.
          if (accepted.some((answer) => normalize(answer) === normalize(typedText))) return;
          const grade = gradeAnswer(
            mvpRegistry,
            question,
            { type: 'type_answer', response: { text: typedText } },
            { locale: 'en', tunables: specMvpTunables },
          );
          expect(grade).toEqual(incorrect());
        },
      ),
      { numRuns: 300 },
    );
  });
});

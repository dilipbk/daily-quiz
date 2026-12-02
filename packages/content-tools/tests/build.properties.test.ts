import { parseLocalDate } from '@repo/game-rules';
import {
  gradeAnswer,
  incorrect,
  mvpRegistry,
  normalizeAnswerText,
  specMvpTunables,
} from '@repo/quiz-engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildEngineQuestion, validateQuestion } from '../src/index.ts';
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

// Review item 2 as a property: a file `validateQuestion` returned builds exactly when none of its
// issues is an error. Digits, short entries and maxTypos 3 give some files errors (EG-34, EG-35).

const today = parseLocalDate('2026-11-30');
const anyEntry = fc.string({
  unit: fc.constantFrom(...letters, ...Array.from('0123456789')),
  minLength: 1,
  maxLength: 12,
});

describe('buildEngineQuestion: only a validated file builds (review item 2)', () => {
  it('builds a file validateQuestion returned exactly when none of its issues is an error', () => {
    let built = 0;
    let refused = 0;
    fc.assert(
      fc.property(
        fc.array(anyEntry, { minLength: 1, maxLength: 3 }),
        fc.constantFrom(undefined, 0, 1, 2, 3),
        (accepted, maxTypos) => {
          const { file, issues } = validateQuestion(typedDraft({ accepted, maxTypos }), { today });
          if (file === undefined) return;
          if (issues.some((found) => found.severity === 'error')) {
            refused += 1;
            expect(() => buildEngineQuestion(file)).toThrow(/validate the file first/i);
          } else {
            built += 1;
            expect(buildEngineQuestion(file).type).toBe('type_answer');
          }
        },
      ),
      { numRuns: 300 },
    );
    // Both sides were reached, so the property says something about each.
    expect(built).toBeGreaterThan(0);
    expect(refused).toBeGreaterThan(0);
  });
});

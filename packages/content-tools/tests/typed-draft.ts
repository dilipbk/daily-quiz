import { parseLocalDate } from '@repo/game-rules';
import { validateQuestion } from '../src/index.ts';
import type { QuestionFile } from '../src/index.ts';

// A typed-answer question file for the tests: sound in every part a test doesn't set, so the
// issues a test sees come from what it set.

const today = parseLocalDate('2026-11-30');
const sourceUrl = 'https://www.example.org/facts';

export type Draft = Record<string, unknown>;

/** The fields every question file holds, whatever its type. */
export const common = {
  locale: 'en',
  domain: 'geography',
  topic: 'countries-capitals',
  difficulty: 'easy',
  drafter: { person: 'example-drafter' },
  prompt: 'Which one is it?',
  explanation: 'Because the facts say so.',
  sources: [{ title: 'Example Publisher: the facts', url: sourceUrl }],
};

export const record = (checked: string[]) => ({
  result: 'pass',
  checker: { ai: { model: 'example-model-1', run: 'check-0001' } },
  checkedOn: '2026-11-23',
  sources: [
    {
      url: sourceUrl,
      publisher: 'Example Publisher',
      tier: 'A',
      openedOn: '2026-11-23',
      quote: 'A sentence from the page that supports the key.',
    },
  ],
  checked: checked.map((part) => ({ part, source: 1 })),
});

export interface TypedOptions {
  readonly accepted: readonly string[];
  readonly rejected?: readonly string[];
  /** Left out of the key when absent. */
  readonly maxTypos?: number;
  /** Makes it a number question: `format: number`, with this `numeric`. */
  readonly numeric?: { value: number; tolerance: number; units?: string[] };
  readonly locale?: string;
  /** The question's prompt; a neutral one by default. */
  readonly prompt?: string;
  /** Written when `maxTypos` is above 0, unless `null`. */
  readonly toleranceNote?: string | null;
  /** By default three of each that grade as listed: the shown answer in three cases, and three far-off answers, after each rejected entry (EG-40). `null` leaves them out. */
  readonly examples?: { accept: string[]; reject: string[] } | null;
}

/** A typed-answer draft as an author writes it. */
export function typedDraft(options: TypedOptions): Draft {
  const { accepted, rejected, maxTypos, numeric } = options;
  const shown = accepted[0] ?? '';
  const examples =
    options.examples === undefined
      ? {
          accept: [shown, shown.toLowerCase(), shown.toUpperCase()],
          reject: [...(rejected ?? []), 'Nothing like it', 'Something else', 'No idea'],
        }
      : options.examples;
  const toleranceNote =
    options.toleranceNote === undefined && maxTypos !== undefined && maxTypos > 0
      ? 'Searched the bank and word lists for real answers within reach: none found.'
      : options.toleranceNote;

  return {
    ...common,
    ...(options.prompt === undefined ? {} : { prompt: options.prompt }),
    id: 'example-typed-question',
    ...(options.locale === undefined ? {} : { locale: options.locale }),
    question: {
      type: 'type_answer',
      payload: { format: numeric === undefined ? 'text' : 'number' },
      key: {
        accepted: [...accepted],
        ...(rejected === undefined ? {} : { rejected: [...rejected] }),
        ...(maxTypos === undefined ? {} : { maxTypos }),
        ...(numeric === undefined ? {} : { numeric }),
      },
    },
    ...(toleranceNote === undefined || toleranceNote === null ? {} : { toleranceNote }),
    ...(examples === null ? {} : { examples }),
    factCheck: record(['key', 'explanation']),
  };
}

/** The file `validateQuestion` returns for a draft that must parse. */
export function fileOf(draft: unknown): QuestionFile {
  const { file, issues } = validateQuestion(draft, { today });
  if (file === undefined) {
    throw new Error(`the draft should parse: ${JSON.stringify(issues)}`);
  }
  return file;
}

/** `validateQuestion`'s issues for a draft. */
export const issuesOf = (draft: unknown) => validateQuestion(draft, { today }).issues;

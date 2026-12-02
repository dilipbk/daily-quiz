import { normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import type { Issue } from '../issues.ts';
import type { QuestionFile } from '../schemas.ts';
import { typeMap } from '../types.ts';

/** Whether `words` appear in `haystack` as one unbroken run. */
const containsRun = (haystack: readonly string[], words: readonly string[]): boolean =>
  words.length > 0 &&
  haystack.some((_, start) => words.every((word, offset) => haystack[start + offset] === word));

/** The words of a normalized answer as an id can spell them: runs of `a-z` and `0-9`. */
const idWordsOf = (form: string): string[] =>
  form.split(/[^a-z0-9]+/u).filter((word) => word !== '');

/** A dot or comma that normalization keeps inside a number: "20,000" and "3.14". */
const NUMBER_SEPARATOR = /(?<=[0-9])[.,](?=[0-9])/gu;

/**
 * The ways an id can spell a normalized answer: split on every character an id can't hold
 * ("20,000 leagues" as `20-000-leagues`), and the same with the separators inside numbers removed
 * (`20000-leagues`).
 */
const spellings = (form: string): string[][] => [
  idWordsOf(form),
  idWordsOf(form.replace(NUMBER_SEPARATOR, '')),
];

/**
 * An id names the subject of a question, never its answer (TX-10, addition C). It is refused when
 * it holds an answer, normalized, as a run of whole hyphen-separated words. An answer under two
 * characters once normalized is skipped, so that "a" can't match.
 */
export function idContainsAnswer(file: QuestionFile): Issue[] {
  const idWords = file.id.split('-');
  for (const answer of typeMap[file.question.type].answerTexts(file.question)) {
    const form = normalizeAnswerText(answer, file.locale, specMvpTunables.type_answer.articles);
    const held = spellings(form).some(
      (words) => Array.from(words.join('')).length >= 2 && containsRun(idWords, words),
    );
    if (!held) continue;
    return [
      {
        code: 'id.contains_answer',
        severity: 'error',
        rules: ['TX-10'],
        path: ['id'],
        message: `This id holds the answer "${answer}". An id names the subject, never the answer: rename it.`,
      },
    ];
  }
  return [];
}

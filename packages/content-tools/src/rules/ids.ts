import { normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import type { Issue } from '../issues.ts';
import type { QuestionFile } from '../schemas.ts';
import { typeMap } from '../types.ts';

/** Whether `words` appear in `haystack` as one unbroken run. */
const containsRun = (haystack: readonly string[], words: readonly string[]): boolean =>
  words.length > 0 &&
  haystack.some((_, start) => words.every((word, offset) => haystack[start + offset] === word));

/**
 * An id names the subject of a question, never its answer (TX-10, addition C). It is refused when
 * it holds an answer, normalized, as a run of whole hyphen-separated words. An answer under two
 * characters once normalized is skipped, so that "a" can't match.
 */
export function idContainsAnswer(file: QuestionFile): Issue[] {
  const idWords = file.id.split('-');
  for (const answer of typeMap[file.question.type].answerTexts(file.question)) {
    const form = normalizeAnswerText(answer, file.locale, specMvpTunables.type_answer.articles);
    const words = form.split(' ').filter((word) => word !== '');
    if (Array.from(words.join('')).length < 2 || !containsRun(idWords, words)) continue;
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

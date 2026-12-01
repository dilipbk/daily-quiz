import type { Block } from '@repo/content-blocks';
import { normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import type { Issue } from '../issues.ts';
import { contentPolicy } from '../policy.ts';
import type { QuestionFile } from '../schemas.ts';
import { visibleText } from '../text.ts';
import { typeMap } from '../types.ts';

// How many options or items a question offers (EG-28, EG-30, EG-31), and options that point at
// the others (EG-25). These run once the engine has checked the triple, so a count the engine
// refuses is reported by the engine alone.

/**
 * An option that refers to the others, once normalized: "all of the above", "none of the above",
 * "both A and B" with single letters or digits (EG-25), and "all of these" and "none of these",
 * which mean the same (review item 11, ruling).
 */
const REFERS_TO_OTHERS =
  /^(?:(?:all|none) of (?:the above|these)|both [\p{L}\p{N}] and [\p{L}\p{N}])$/u;

/** A count outside `contentPolicy.optionCounts` for the question's type. */
export function optionCount(file: QuestionFile): Issue[] {
  const { question } = file;
  const limit = contentPolicy.optionCounts[question.type];
  if (limit === undefined) return [];
  const count = typeMap[question.type].entries(question).length;
  if (count >= limit.min && count <= limit.max) return [];

  const list = question.type === 'ordering' ? 'items' : 'options';
  const range =
    limit.max === limit.min + 1
      ? `${String(limit.min)} or ${String(limit.max)}`
      : `${String(limit.min)} to ${String(limit.max)}`;
  return [
    {
      code: 'options.count',
      severity: 'error',
      rules: [limit.rule],
      path: ['question', 'payload', list],
      message: `This question has ${String(count)} ${count === 1 ? list.slice(0, -1) : list}. Give it ${range}.`,
    },
  ];
}

/** An ordering of other than the usual number of items, unless it is meant to be hard (EG-31). */
export function orderingNotFour(file: QuestionFile): Issue[] {
  const { question } = file;
  if (question.type !== 'ordering' || file.difficulty === 'hard') return [];
  const count = typeMap.ordering.entries(question).length;
  const usual = contentPolicy.orderingItems;
  if (count === usual) return [];
  return [
    {
      code: 'ordering.not_four',
      severity: 'warning',
      rules: ['EG-31'],
      path: ['question', 'payload', 'items'],
      message: `This ordering has ${String(count)} items. Use ${String(usual)} unless the question is meant to be hard: one misplaced item scores nothing.`,
    },
  ];
}

/** An option that refers to the others, which the app may shuffle (EG-25). */
export function refersToOthers(file: QuestionFile): Issue[] {
  const { question } = file;
  if (question.type === 'ordering') return [];
  return typeMap[question.type].entries(question).flatMap(({ id = '', path, blocks }, index) => {
    const written = visibleText(blocks as readonly Block[]);
    const form = normalizeAnswerText(written, file.locale, specMvpTunables.type_answer.articles);
    if (!REFERS_TO_OTHERS.test(form)) return [];
    return [
      {
        code: 'options.refers_to_others',
        severity: 'error',
        rules: ['EG-25'],
        path: ['question', 'payload', 'options', index, ...path.slice(2)],
        message: `Option "${id}" ("${written}") points at the other options, which the app may shuffle. Write an answer that stands on its own.`,
      },
    ];
  });
}

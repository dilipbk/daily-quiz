import type { SessionQuestion } from '@repo/contracts';
import type { Answer, QuestionType } from '@repo/quiz-engine';
import type { ComponentType } from 'react';

import { singleChoice } from './single-choice';

export interface AnswerZoneProps {
  item: SessionQuestion;
  given: Answer | undefined;
  /** The result shows: which answer is right, and whether the given one was. */
  revealed: boolean;
  onSubmit: (answer: Answer) => void;
}

/** What the session screen needs from a question type, so it never names one (QT-01). */
export interface QuestionRenderer {
  Answers: ComponentType<AnswerZoneProps>;
  /** The right answer in words. */
  answerText: (item: SessionQuestion) => string;
}

// shortcut: partial until FE-04 draws every type; then `satisfies Record<QuestionType, QuestionRenderer>`.
const renderers: Partial<Record<QuestionType, QuestionRenderer>> = { single_choice: singleChoice };

export const rendererOf = ({ question }: SessionQuestion) => renderers[question.type];

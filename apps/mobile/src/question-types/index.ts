import type { SessionQuestion } from '@repo/contracts';
import type { Answer, MvpTunables, QuestionType } from '@repo/quiz-engine';
import type { ImageBlock } from '@repo/content-blocks';
import type { ComponentType } from 'react';

import { imageChoice } from './image-choice';
import { ordering } from './ordering';
import { singleChoice } from './single-choice';
import { trueFalse } from './true-false';
import { typeAnswer } from './type-answer';

export interface AnswerZoneProps {
  item: SessionQuestion;
  given: Answer | undefined;
  /** The result shows: which answer is right, and whether the given one was. */
  revealed: boolean;
  /** The session's, as the grade used them. */
  tunables: MvpTunables;
  onSubmit: (answer: Answer) => void;
}

/** What the session screen needs from a question type, so it never names one (QT-01). */
export interface QuestionRenderer {
  Answers: ComponentType<AnswerZoneProps>;
  /** The right answer in words. */
  answerText: (item: SessionQuestion) => string;
  /** The right answer's picture, for a type whose answers are pictures. */
  answerPicture?: (item: SessionQuestion) => ImageBlock | undefined;
}

// shortcut: partial until every type is drawn; then `satisfies Record<QuestionType, QuestionRenderer>`.
const renderers: Partial<Record<QuestionType, QuestionRenderer>> = {
  single_choice: singleChoice,
  true_false: trueFalse,
  image_choice: imageChoice,
  type_answer: typeAnswer,
  ordering,
};

export const rendererOf = ({ question }: SessionQuestion) => renderers[question.type];

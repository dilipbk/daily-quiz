import type { SessionQuestion } from '@repo/contracts';
import type { Answer, MvpTunables, QuestionType } from '@repo/quiz-engine';
import type { ImageBlock } from '@repo/content-blocks';
import type { AnswerNote } from '../design-system/components';
import type { ComponentType } from 'react';

import { imageChoice } from './image-choice';
import { ordering } from './ordering';
import { singleChoice } from './single-choice';
import { trueFalse } from './true-false';
import { typeAnswer } from './type-answer';

export interface AnswerZoneProps {
  item: SessionQuestion;
  /** `null` when the time ran out first (ADR 0084). */
  given: Answer | null | undefined;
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
  /** How a right answer was accepted, for the explanation, if that needs saying. */
  answerNote?: (
    item: SessionQuestion,
    answer: Answer,
    tunables: MvpTunables,
  ) => AnswerNote | undefined;
}

// A type with no renderer fails the build (ADR 0020).
const renderers = {
  single_choice: singleChoice,
  true_false: trueFalse,
  image_choice: imageChoice,
  type_answer: typeAnswer,
  ordering,
} satisfies Record<QuestionType, QuestionRenderer>;

export const rendererOf = ({ question }: SessionQuestion): QuestionRenderer =>
  renderers[question.type];

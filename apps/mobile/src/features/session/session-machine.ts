import type { SessionQuestion } from '@repo/contracts';
import {
  gradeAnswer,
  mvpRegistry,
  type Answer,
  type Grade,
  type MvpTunables,
} from '@repo/quiz-engine';
import { KeyboardController } from 'react-native-keyboard-controller';
import { assign, setup } from 'xstate';

import { haptics } from '../../lib/haptics';

export interface GivenAnswer {
  readonly questionId: string;
  readonly answer: Answer;
  readonly grade: Grade;
  /** From the question's arrival to the tap, the explanation left out. */
  readonly elapsedMs: number;
}

interface SessionInput {
  /** At least one. */
  readonly questions: readonly SessionQuestion[];
  readonly tunables: MvpTunables;
}

interface SessionContext extends SessionInput {
  readonly index: number;
  readonly answers: readonly GivenAnswer[];
  readonly shownAt: number;
}

/** One player's way through a set of questions (§10.2), in the rhythm of §10.4. */
export const sessionMachine = setup({
  types: {
    input: {} as SessionInput,
    context: {} as SessionContext,
    events: {} as { type: 'SUBMIT'; answer: Answer } | { type: 'NEXT' },
  },
  // `arrive`: a double tap on Next question ends on an answer of the question that replaced it.
  delays: { arrive: 250, lock: 150, reveal: 600 },
  guards: {
    isLast: ({ context }) => context.index === context.questions.length - 1,
  },
  actions: {
    playResult: ({ context }) => {
      haptics[context.answers.at(-1)?.grade.status === 'correct' ? 'correct' : 'wrong']();
    },
    // Up through the reveal, down for the explanation (DS-04 decision 32). Not `Keyboard.dismiss`:
    // on Android its blur reaches the field after the field is gone, and the keyboard stays.
    closeKeyboard: () => {
      void KeyboardController.dismiss();
    },
  },
}).createMachine({
  id: 'session',
  initial: 'presenting',
  context: ({ input }) => ({ ...input, index: 0, answers: [], shownAt: 0 }),
  states: {
    presenting: {
      entry: assign({ shownAt: () => Date.now() }),
      initial: 'arriving',
      states: {
        arriving: { after: { arrive: 'open' } },
        open: {
          on: {
            SUBMIT: {
              target: '#session.locked',
              actions: assign(({ context, event: { answer } }) => {
                const item = context.questions[context.index];
                if (!item) return {};
                const grade = gradeAnswer(mvpRegistry, item.question, answer, {
                  locale: item.locale,
                  tunables: context.tunables,
                });
                const elapsedMs = Date.now() - context.shownAt;
                return {
                  answers: [...context.answers, { questionId: item.id, answer, grade, elapsedMs }],
                };
              }),
            },
          },
        },
      },
    },
    locked: { after: { lock: { target: 'revealing', actions: 'playResult' } } },
    revealing: { after: { reveal: 'explaining' }, exit: 'closeKeyboard' },
    explaining: {
      on: {
        NEXT: [
          { guard: 'isLast', target: 'finished' },
          { target: 'presenting', actions: assign({ index: ({ context }) => context.index + 1 }) },
        ],
      },
    },
    finished: { type: 'final' },
  },
});

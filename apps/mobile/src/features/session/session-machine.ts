import type { SessionQuestion } from '@repo/contracts';
import {
  gradeAnswer,
  mvpRegistry,
  type Answer,
  type Grade,
  scoreSession,
  type MvpTunables,
  type ScoringConfig,
} from '@repo/quiz-engine';
import { KeyboardController } from 'react-native-keyboard-controller';
import { assign, not, setup } from 'xstate';

import { announce } from '../../lib/a11y/announce';
import { haptics } from '../../lib/haptics';
import { i18n } from '../../lib/i18n';
import { sound } from '../../lib/sound';
import { timerFactor, type TimerSetting } from '../../lib/timer-setting';
import type { SessionProgress } from './session-progress';

/** One question's entry in the completion (ADR 0084). */
export interface GivenAnswer {
  readonly questionId: string;
  /** `null` when the question timed out. */
  readonly answer: Answer | null;
  readonly grade: Grade;
  /** Whole milliseconds the question was open, pauses left out: what the speed bonus reads. */
  readonly elapsedMs: number;
  readonly pausedMs: number;
  /** Scored against the Standard limit under every timer setting (D13, ADR 0124). */
  readonly timed: true;
}

interface SessionInput {
  /** At least one. */
  readonly questions: readonly SessionQuestion[];
  readonly tunables: MvpTunables;
  readonly timer: TimerSetting;
  /** Where a session left on this phone stands: it opens paused there (§10.6). */
  readonly restored?: SessionProgress;
}

/** Where a pause returns to. */
type Resumable = 'intro' | 'presenting' | 'explaining';

interface SessionContext extends Omit<SessionInput, 'restored'> {
  readonly index: number;
  readonly answers: readonly GivenAnswer[];
  /** When the question arrived, by the monotonic clock. */
  readonly shownAt: number;
  /** When its clock last started running. */
  readonly runFrom: number;
  /** How long its clock has run before `runFrom`. */
  readonly openMs: number;
  readonly pausedMs: number;
  /** When the clock began to wait for the question's pictures. */
  readonly waitFrom: number;
  /** Questions whose pictures have loaded or failed: either way the clock need not wait. */
  readonly ready: readonly string[];
  readonly resumeTo: Resumable;
  /** When the pause began, by the monotonic clock. */
  readonly pauseFrom: number;
  /** Opened from saved progress and not yet resumed (DS-04 14.2). */
  readonly restored: boolean;
}

/** What saved progress keeps of the session (§10.6). */
export type Progress = Pick<
  SessionProgress,
  'timer' | 'index' | 'phase' | 'answers' | 'openMs' | 'pausedMs'
>;

export function progressOf({ timer, index, answers, openMs, pausedMs }: SessionContext): Progress {
  return {
    timer,
    index,
    phase: answers.length > index ? 'explaining' : 'presenting',
    answers: answers.map(({ questionId, answer, elapsedMs, pausedMs }) => ({
      questionId,
      answer,
      elapsedMs,
      pausedMs,
    })),
    openMs: Math.round(openMs),
    pausedMs: Math.round(pausedMs),
  };
}

/** The moments the screen reader hears from the clock (DS-03 9.1). */
export type TimerMoment = 'warning' | 'timeUp';

// Monotonic, so a change of the device's clock or zone moves no deadline.
const now = () => performance.now();

/** The open question's clock in milliseconds, or `null` with the Untimed setting. */
export function limitOf({
  questions,
  index,
  timer,
}: Pick<SessionContext, 'questions' | 'index' | 'timer'>) {
  const factor = timerFactor[timer];
  const item = questions[index];
  return factor === null || !item ? null : item.standardLimitMs * factor;
}

/** What is left on the open question's clock when it (re)starts. */
export const remainingOf = (context: SessionContext) => {
  const limit = limitOf(context);
  return limit === null ? null : Math.max(0, limit - context.openMs);
};

/** Delay and guard for a moment `before` ms ahead of the deadline, once per question. */
const ahead = (before: number) => ({
  delay: ({ context }: { context: SessionContext }) =>
    Math.max(0, (remainingOf(context) ?? 0) - before),
  guard: ({ context }: { context: SessionContext }) => (remainingOf(context) ?? -1) > before,
});

/** The session's points so far, by the shared engine (§10.5); the server's are authoritative. */
export function pointsOf(
  answers: readonly GivenAnswer[],
  questions: readonly SessionQuestion[],
  scoring: ScoringConfig,
) {
  const inputs = answers.flatMap(({ questionId, grade, elapsedMs }) => {
    const item = questions.find(({ id }) => id === questionId);
    if (!item) return [];
    const { difficultyMultiplier, standardLimitMs } = item;
    return [{ grade, difficultyMultiplier, timing: { timed: true, elapsedMs, standardLimitMs } }];
  });
  return scoreSession(inputs, scoring).totalPoints;
}

const gradeOf = (
  item: SessionQuestion,
  answer: Answer | null,
  tunables: MvpTunables,
): GivenAnswer['grade'] =>
  gradeAnswer(mvpRegistry, item.question, answer, { locale: item.locale, tunables });

const record = (context: SessionContext, answer: Answer | null) => {
  const item = context.questions[context.index];
  if (!item) return {};
  const entry: GivenAnswer = {
    questionId: item.id,
    answer,
    grade: gradeOf(item, answer, context.tunables),
    elapsedMs: Math.round(context.openMs),
    pausedMs: Math.round(context.pausedMs),
    timed: true,
  };
  return { answers: [...context.answers, entry] };
};

/** The saved answers graded again; one whose question is gone is dropped. */
export function regraded(
  questions: readonly SessionQuestion[],
  tunables: MvpTunables,
  answers: SessionProgress['answers'],
) {
  return answers.flatMap(({ questionId, answer, elapsedMs, pausedMs }): GivenAnswer[] => {
    const item = questions.find(({ id }) => id === questionId);
    if (!item) return [];
    const grade = gradeOf(item, answer, tunables);
    return [{ questionId, answer, grade, elapsedMs, pausedMs, timed: true }];
  });
}

/** Pauses, to return to `resumeTo` (§10.2 paused): for the background and for Leave quiz alike. */
const pauseFor = (resumeTo: Resumable) => {
  const pause = {
    target: '#session.paused',
    // An answer in leaves no field to type in: the reveal would have closed the keyboard.
    actions: [
      { type: 'pauseFor', params: resumeTo },
      ...(resumeTo === 'explaining' ? (['closeKeyboard'] as const) : []),
    ],
  } as const;
  return { BACKGROUND: pause, QUIT_REQUESTED: pause };
};

const tick = () => {
  haptics.tick();
  sound.tick();
};

/**
 * One player's way through a set of questions (§10.2), in the rhythm of §10.4. The machine owns
 * each deadline (§10.3): one timer per moment, and a tick changes no state, so nothing renders.
 */
export const sessionMachine = setup({
  types: {
    input: {} as SessionInput,
    context: {} as SessionContext,
    events: {} as
      | { type: 'SUBMIT'; answer: Answer }
      | { type: 'NEXT' }
      | { type: 'MEDIA_READY'; questionId: string }
      | { type: 'BACKGROUND' }
      | { type: 'QUIT_REQUESTED' }
      | { type: 'RESUME' }
      | { type: 'LEAVE' },
  },
  delays: {
    lock: 150,
    // Then a picture still loading counts as failed, and shows its alt text.
    mediaWait: 5000,
    reveal: 600,
    // Each number of the 3-2-1.
    countdown: 1000,
    warning: ahead(5000).delay,
    tick3: ahead(3000).delay,
    tick2: ahead(2000).delay,
    tick1: ahead(1000).delay,
    deadline: ahead(0).delay,
  },
  guards: {
    untimed: ({ context }) => limitOf(context) === null,
    restored: ({ context }) => context.restored,
    resumesTo: ({ context }, resumeTo: Resumable) => context.resumeTo === resumeTo,
    waitsForMedia: ({ context }) => {
      const item = context.questions[context.index];
      return (
        item !== undefined &&
        !context.ready.includes(item.id) &&
        item.renderings.media.some(({ kind }) => kind === 'image')
      );
    },
    // A double tap on Next question must not answer the question that replaced it.
    armed: ({ context }) => now() - context.shownAt >= 250,
    isLast: ({ context }) => context.index === context.questions.length - 1,
    before5: ahead(5000).guard,
    before3: ahead(3000).guard,
    before2: ahead(2000).guard,
    before1: ahead(1000).guard,
    timed: ({ context }) => limitOf(context) !== null,
  },
  actions: {
    countdown: () => {
      sound.countdown();
    },
    tick,
    announce: (_, { moment }: { moment: TimerMoment }) => {
      announce(
        moment === 'warning'
          ? i18n.t('a11y.session.timer.left', { n: 5 })
          : i18n.t('a11y.session.timer.timeUp'),
      );
    },
    // The screen saves the answers.
    finish: () => undefined,
    // The screen saves the progress, unless the session is practice (ADR 0125).
    save: () => undefined,
    pauseFor: assign((_, resumeTo: Resumable) => ({ resumeTo })),
    // A new question's clock: not on Resume, which returns to the same one.
    newQuestion: assign({ openMs: 0, pausedMs: 0 }),
    playResult: ({ context }) => {
      const correct = context.answers.at(-1)?.grade.status === 'correct';
      haptics[correct ? 'correct' : 'wrong']();
      sound[correct ? 'correct' : 'wrong']();
    },
    // Up through the reveal, down for the explanation. Not `Keyboard.dismiss`:
    // on Android its blur reaches the field after the field is gone, and the keyboard stays.
    closeKeyboard: () => {
      void KeyboardController.dismiss();
    },
  },
}).createMachine({
  id: 'session',
  initial: 'starting',
  context: ({ input: { restored, ...input } }) => ({
    ...input,
    index: restored?.index ?? 0,
    answers: restored ? regraded(input.questions, input.tunables, restored.answers) : [],
    shownAt: 0,
    runFrom: 0,
    openMs: restored?.openMs ?? 0,
    // The time the app was closed is pause time; none if the clock was set back since (§10.3).
    pausedMs: restored ? restored.pausedMs + Math.max(0, Date.now() - restored.savedAt) : 0,
    waitFrom: 0,
    ready: [],
    resumeTo: restored?.phase ?? 'presenting',
    pauseFrom: 0,
    restored: restored !== undefined,
  }),
  on: {
    MEDIA_READY: {
      actions: assign({
        ready: ({ context, event }) =>
          context.ready.includes(event.questionId)
            ? context.ready
            : [...context.ready, event.questionId],
      }),
    },
  },
  states: {
    // The 3-2-1 is for a clock that is about to run.
    starting: {
      always: [
        { guard: 'restored', target: 'paused' },
        { guard: 'untimed', target: 'presenting' },
        { target: 'intro' },
      ],
    },
    intro: {
      entry: 'countdown',
      on: pauseFor('intro'),
      initial: 'three',
      states: {
        three: { after: { countdown: { target: 'two', actions: 'countdown' } } },
        two: { after: { countdown: { target: 'one', actions: 'countdown' } } },
        one: { after: { countdown: { target: '#session.presenting', actions: 'newQuestion' } } },
      },
    },
    presenting: {
      entry: [assign({ shownAt: now }), 'save'],
      on: {
        ...pauseFor('presenting'),
        SUBMIT: {
          guard: 'armed',
          target: 'locked',
          actions: assign(({ context, event }) => record(context, event.answer)),
        },
      },
      initial: 'starting',
      states: {
        starting: {
          always: [{ guard: 'waitsForMedia', target: 'waiting' }, { target: 'running' }],
        },
        // The clock holds, in its paused look, and the wait is logged as pause time.
        waiting: {
          entry: assign({ waitFrom: now }),
          exit: assign({ pausedMs: ({ context }) => context.pausedMs + now() - context.waitFrom }),
          always: { guard: not('waitsForMedia'), target: 'running' },
          after: { mediaWait: 'running' },
        },
        running: {
          entry: assign({ runFrom: now }),
          exit: assign({ openMs: ({ context }) => context.openMs + now() - context.runFrom }),
          after: {
            warning: {
              guard: 'before5',
              actions: { type: 'announce', params: { moment: 'warning' } },
            },
            tick3: { guard: 'before3', actions: 'tick' },
            tick2: { guard: 'before2', actions: 'tick' },
            tick1: { guard: 'before1', actions: 'tick' },
            deadline: {
              guard: 'timed',
              target: '#session.locked',
              actions: [
                assign(({ context }) => record(context, null)),
                { type: 'announce', params: { moment: 'timeUp' } },
              ],
            },
          },
        },
      },
    },
    // A pause here returns to the explanation: the answer is in.
    locked: {
      on: pauseFor('explaining'),
      after: { lock: { target: 'revealing', actions: 'playResult' } },
    },
    revealing: {
      on: pauseFor('explaining'),
      after: { reveal: 'explaining' },
      exit: 'closeKeyboard',
    },
    explaining: {
      entry: 'save',
      on: {
        ...pauseFor('explaining'),
        NEXT: [
          { guard: 'isLast', target: 'finishing' },
          {
            target: 'presenting',
            actions: [assign({ index: ({ context }) => context.index + 1 }), 'newQuestion'],
          },
        ],
      },
    },
    // One cover for every pause (DS-04 decision 12); its time is logged with the question's.
    paused: {
      entry: [assign({ pauseFrom: now }), 'save'],
      exit: assign({
        pausedMs: ({ context }) => context.pausedMs + now() - context.pauseFrom,
        restored: false,
      }),
      on: {
        RESUME: [
          { guard: { type: 'resumesTo', params: 'intro' }, target: 'intro' },
          { guard: { type: 'resumesTo', params: 'explaining' }, target: 'explaining' },
          { target: 'presenting' },
        ],
        LEAVE: 'abandoned',
      },
    },
    // Saving is instant until there is an outbox, so `OK` and `QUEUED` are the same step.
    finishing: { entry: 'finish', always: 'results' },
    results: { type: 'final' },
    abandoned: { type: 'final' },
  },
});

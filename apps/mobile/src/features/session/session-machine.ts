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
}

interface SessionContext extends SessionInput {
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

const record = (context: SessionContext, answer: Answer | null) => {
  const item = context.questions[context.index];
  if (!item) return {};
  const grade = gradeAnswer(mvpRegistry, item.question, answer, {
    locale: item.locale,
    tunables: context.tunables,
  });
  const entry: GivenAnswer = {
    questionId: item.id,
    answer,
    grade,
    elapsedMs: Math.round(context.openMs),
    pausedMs: Math.round(context.pausedMs),
    timed: true,
  };
  return { answers: [...context.answers, entry] };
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
      | { type: 'MEDIA_READY'; questionId: string },
  },
  delays: {
    // A double tap on Next question must not answer the question that replaced it.
    arrive: 250,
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
    waitsForMedia: ({ context }) => {
      const item = context.questions[context.index];
      return (
        item !== undefined &&
        !context.ready.includes(item.id) &&
        item.renderings.media.some(({ kind }) => kind === 'image')
      );
    },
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
  context: ({ input }) => ({
    ...input,
    index: 0,
    answers: [],
    shownAt: 0,
    runFrom: 0,
    openMs: 0,
    pausedMs: 0,
    waitFrom: 0,
    ready: [],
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
    starting: { always: [{ guard: 'untimed', target: 'presenting' }, { target: 'intro' }] },
    intro: {
      entry: 'countdown',
      initial: 'three',
      states: {
        three: { after: { countdown: { target: 'two', actions: 'countdown' } } },
        two: { after: { countdown: { target: 'one', actions: 'countdown' } } },
        one: { after: { countdown: '#session.presenting' } },
      },
    },
    presenting: {
      entry: assign({ shownAt: now, openMs: 0, pausedMs: 0 }),
      on: {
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
    locked: { after: { lock: { target: 'revealing', actions: 'playResult' } } },
    revealing: { after: { reveal: 'explaining' }, exit: 'closeKeyboard' },
    explaining: {
      on: {
        NEXT: [
          { guard: 'isLast', target: 'finishing' },
          { target: 'presenting', actions: assign({ index: ({ context }) => context.index + 1 }) },
        ],
      },
    },
    // Saving is instant until there is an outbox, so `OK` and `QUEUED` are the same step.
    finishing: { entry: 'finish', always: 'results' },
    results: { type: 'final' },
  },
});

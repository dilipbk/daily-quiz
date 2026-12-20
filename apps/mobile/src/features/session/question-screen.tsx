import type { SessionQuestion } from '@repo/contracts';
import type { MvpTunables, ScoringConfig } from '@repo/quiz-engine';
import { useActorRef, useSelector } from '@xstate/react';
import type { SnapshotFrom } from 'xstate';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import {
  ScrollView,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ViewProps,
  type ScrollViewInstance,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import { Button, ExplanationPanel, QuestionView } from '../../design-system/components';
import { useLargeText } from '../../design-system/use-large-text';
import { domainOf, type Category } from '../../lib/domains';
import { useScreenReader } from '../../lib/a11y/use-screen-reader';
import { useKey, useKeyListener } from '../../lib/keys';
import { timerFactor, type TimerSetting } from '../../lib/timer-setting';
import { rendererOf } from '../../question-types';
import { Intro } from './intro';
import { SessionHeader } from './session-header';
import {
  limitOf,
  pointsOf,
  remainingOf,
  sessionMachine,
  type GivenAnswer,
} from './session-machine';
import { useClock } from './use-clock';

interface QuestionScreenProps {
  /** At least one, each of a type with a renderer. */
  /** Shown on the intro: the quiz's name. */
  title: string;
  questions: readonly SessionQuestion[];
  tunables: MvpTunables;
  scoring: ScoringConfig;
  /** The player's, as the session started: a change mid-quiz waits for the next one. */
  timer: TimerSetting;
  onLeave: () => void;
  /** At See results, with every answer. */
  onFinish: (answers: readonly GivenAnswer[]) => void;
}

/**
 * A question and its answers, then its result and explanation (§9.2). The answers are pinned in
 * thumb reach; at the accessibility text sizes (ADR 0115), or when they would leave the question
 * too little room, the page is one scroll.
 */
export function QuestionScreen({
  title,
  questions,
  tunables,
  scoring,
  timer,
  onLeave,
  onFinish,
}: QuestionScreenProps) {
  const { t } = useTranslation();
  const largeText = useLargeText();
  const { height } = useWindowDimensions();
  const [tallId, setTallId] = useState<string>();
  const reduceMotion = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const actor = useActorRef(
    sessionMachine.provide({
      actions: {
        finish: ({ context }) => {
          finish.current(context.answers);
        },
      },
    }),
    { input: { questions, tunables, timer } },
  );
  // Narrow slices, so a tick of the clock, which changes no state, renders nothing (§10.3).
  const phase = useSelector(actor, phaseOf);
  const index = useSelector(actor, ({ context }) => context.index);
  const answers = useSelector(actor, ({ context }) => context.answers);
  const remaining = useClock(actor);
  const waiting = useSelector(actor, (snapshot) => snapshot.matches({ presenting: 'waiting' }));
  // Changes only as the clock stops or starts, never per tick.
  const stoppedMs = useSelector(actor, (snapshot) =>
    snapshot.matches({ presenting: 'running' })
      ? undefined
      : (remainingOf(snapshot.context) ?? undefined),
  );

  // This question's pictures and the next one's, fetched while this one shows (§10.7). The clock
  // waits for this one's, up to 5 s.
  useEffect(() => {
    let live = true;
    for (const { id, renderings } of questions.slice(index, index + 2)) {
      const urls = renderings.media.flatMap((asset) =>
        asset.kind === 'image' ? asset.sources.map(({ url }) => url) : [],
      );
      if (urls.length === 0) continue;
      // Loaded or failed, waiting longer would not bring them.
      const ready = () => {
        if (live) actor.send({ type: 'MEDIA_READY', questionId: id });
      };
      Image.prefetch(urls).then(ready, ready);
    }
    return () => {
      live = false;
    };
  }, [actor, index, questions]);

  const explaining = phase === 'explaining' || phase === 'finishing' || phase === 'results';
  const last = index === questions.length - 1;
  const goOn = () => {
    actor.send({ type: 'NEXT' });
  };
  const screenReader = useScreenReader();
  // Off with a screen reader: on Android the listener's view is an empty stop (ADR 0127). Back
  // at each explanation: Android gives a vanished answer's focus to Leave quiz, where Enter leaves.
  useKeyListener(!screenReader, explaining);
  // Enter goes on and Esc leaves; the answers take their own keys (§9.2, A11Y-11).
  useKey((key) => {
    if (key === 'Escape') onLeave();
    if (key === 'Enter' && explaining) goOn();
  });

  const item = questions[index];
  if (!item) return null;
  const renderer = rendererOf(item);
  const onePage = largeText || tallId === item.id;
  const given = answers[index];
  // The result reaches the header at the reveal, not at the tap.
  const shown = phase === 'locked' ? answers.slice(0, -1) : answers;
  const limitMs = limitOf({ questions, index, timer });
  const factor = timerFactor[timer];
  const header = (
    <SessionHeader
      onLeave={onLeave}
      total={questions.length}
      marks={shown.map(({ grade }) => (grade.status === 'correct' ? 'correct' : 'incorrect'))}
      domain={item.domain}
      clock={
        limitMs === null
          ? undefined
          : {
              remaining,
              limitMs,
              factor: factor === 1.5 || factor === 2 ? factor : undefined,
              paused: waiting,
              stoppedMs,
            }
      }
      points={pointsOf(shown, questions, scoring)}
    />
  );
  const countdown = introNumbers[phase];
  if (countdown !== undefined) {
    return (
      <View style={styles.root(domainOf(item.domain).category)}>
        {header}
        <Intro title={title} count={questions.length} at={countdown} domain={item.domain} />
      </View>
    );
  }
  const answerZone = (
    <renderer.Answers
      item={item}
      given={given?.answer}
      revealed={phase === 'revealing'}
      tunables={tunables}
      onSubmit={(answer) => {
        actor.send({ type: 'SUBMIT', answer });
      }}
    />
  );
  const showResult = ({ nativeEvent }: LayoutChangeEvent) => {
    scroll.current?.scrollTo({ y: nativeEvent.layout.y, animated: !reduceMotion });
  };
  return (
    // The pinned answers and Check answer ride above the keyboard (DS-04 handoff, ADR 0127).
    <KeyboardAvoidingView behavior="padding" style={styles.root(domainOf(item.domain).category)}>
      {header}
      <ScrollView
        key={item.id}
        ref={scroll}
        testID="question-page"
        // At large text the answers scroll here: a tap on them must count, not only close the keyboard.
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, onePage && !explaining && styles.toTheEdge]}
      >
        <QuestionView
          at={index + 1}
          total={questions.length}
          domain={item.domain}
          prompt={item.prompt}
          renderings={item.renderings}
        />
        {explaining && (
          <ExplanationPanel
            result={
              given?.answer === null
                ? 'timeUp'
                : given?.grade.status === 'correct'
                  ? 'correct'
                  : 'incorrect'
            }
            answer={renderer.answerText(item)}
            picture={renderer.answerPicture?.(item)}
            note={given?.answer ? renderer.answerNote?.(item, given.answer, tunables) : undefined}
            {...item.explanation}
            onLayout={showResult}
            style={!onePage && styles.low}
          />
        )}
        {onePage && !explaining && answerZone}
      </ScrollView>
      {explaining ? (
        <Pinned>
          <Button label={t(last ? 'session.seeResults' : 'session.next')} onPress={goOn} />
        </Pinned>
      ) : (
        !onePage && (
          <Pinned
            testID="pinned-answers"
            onLayout={({ nativeEvent }) => {
              // Only as it arrives: the words of a result make the tiles taller.
              const tall = nativeEvent.layout.height > height * 0.65;
              if (tall && phase === 'presenting') setTallId(item.id);
            }}
          >
            {answerZone}
          </Pinned>
        )
      )}
    </KeyboardAvoidingView>
  );
}

const introNumbers: Partial<Record<string, number>> = {
  'intro.three': 3,
  'intro.two': 2,
  'intro.one': 1,
};

/** The machine's state as one string: the top state, and the intro's number. */
function phaseOf({ value }: SnapshotFrom<typeof sessionMachine>): string {
  if (typeof value === 'string') return value;
  const [top, sub] = Object.entries(value)[0] ?? [];
  return top === 'intro' ? `intro.${String(sub)}` : (top ?? '');
}

// Its own component, so it takes the current theme and insets when it appears.
function Pinned(props: ViewProps) {
  return <View {...props} style={styles.pinned} />;
}

const styles = StyleSheet.create((theme, rt) => ({
  root: (category: Category) => ({
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.category[category].tint,
  }),
  content: {
    flexGrow: 1,
    gap: theme.space.md,
    paddingTop: theme.space.sm,
    paddingHorizontal: theme.space.gutterPhone,
    paddingBottom: theme.space.lg,
  },
  // Nothing is pinned below, so the last answer clears the system bar itself.
  toTheEdge: { paddingBottom: rt.insets.bottom + theme.space.lg },
  // In the answers' place, in thumb reach.
  low: { marginTop: 'auto' },
  pinned: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.gutterPhone,
    paddingBottom: rt.insets.bottom + theme.space.lg,
  },
}));

import type { SessionQuestion } from '@repo/contracts';
import type { MvpTunables, ScoringConfig } from '@repo/quiz-engine';
import { useActorRef, useSelector } from '@xstate/react';
import type { SnapshotFrom } from 'xstate';
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import {
  Alert,
  AppState,
  BackHandler,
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
import { PauseCover } from './pause-cover';
import { SessionHeader } from './session-header';
import {
  limitOf,
  pointsOf,
  progressOf,
  remainingOf,
  sessionMachine,
  type GivenAnswer,
  type Progress,
} from './session-machine';
import type { SessionProgress } from './session-progress';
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
  /** Saved progress to open paused on (§10.6). */
  restored?: SessionProgress;
  /** What Leave quiz says, asked as the player asks to leave (DS-04 board 15). */
  exitMessage: () => { body: string; destructive: boolean };
  /** Once leaving is confirmed. */
  onLeave: () => void;
  /** At each step worth resuming from; none for practice (ADR 0125). */
  onProgress?: (progress: Progress) => void;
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
  restored,
  exitMessage,
  onLeave,
  onProgress,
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
  const save = useRef(onProgress);
  save.current = onProgress;
  const actor = useActorRef(
    sessionMachine.provide({
      actions: {
        finish: ({ context }) => {
          finish.current(context.answers);
        },
        save: ({ context }) => {
          save.current?.(progressOf(context));
        },
      },
    }),
    { input: { questions, tunables, timer, restored } },
  );
  // Narrow slices, so a tick of the clock, which changes no state, renders nothing (§10.3).
  const phase = useSelector(actor, phaseOf);
  const index = useSelector(actor, ({ context }) => context.index);
  const answers = useSelector(actor, ({ context }) => context.answers);
  const remaining = useClock(actor);
  const waiting = useSelector(actor, (snapshot) => snapshot.matches({ presenting: 'waiting' }));
  const resumeTo = useSelector(actor, ({ context }) => context.resumeTo);
  const wasRestored = useSelector(actor, ({ context }) => context.restored);
  const paused = phase === 'paused';
  // The cover fades before the clock restarts; each resume lands the screen reader again, on the
  // explanation or else the question (A11Y-02).
  const [lifting, setLifting] = useState(false);
  const [resumes, setResumes] = useState({ question: 0, explanation: 0 });
  const lift = () => {
    setLifting(true);
  };
  const lifted = useCallback(() => {
    const on = actor.getSnapshot().context.resumeTo === 'explaining' ? 'explanation' : 'question';
    setLifting(false);
    setResumes((count) => ({ ...count, [on]: count[on] + 1 }));
    actor.send({ type: 'RESUME' });
  }, [actor]);
  // Esc can arrive again while the question is open; one question at a time.
  const asking = useRef(false);
  // Behind Leave quiz the cover keeps the screen reader off it: the alert has it.
  const [leaving, setLeaving] = useState(false);
  const keepPlaying = () => {
    asking.current = false;
    setLeaving(false);
    lift();
  };
  const askToLeave = () => {
    if (asking.current) return;
    setLifting(false);
    actor.send({ type: 'QUIT_REQUESTED' });
    if (!actor.getSnapshot().matches('paused')) return;
    asking.current = true;
    setLeaving(true);
    const { body, destructive } = exitMessage();
    Alert.alert(
      t('exit.title'),
      body,
      [
        { text: t('exit.keep'), style: 'cancel', onPress: keepPlaying },
        {
          text: t('exit.leave'),
          style: destructive ? 'destructive' : 'default',
          onPress: () => {
            actor.send({ type: 'LEAVE' });
            onLeave();
          },
        },
      ],
      // The scrim and Android back keep playing (DS-04 decision 17).
      { cancelable: true, onDismiss: keepPlaying },
    );
  };
  const leave = useRef(askToLeave);
  leave.current = askToLeave;

  // Away from the app is a pause, whatever the timer setting (§10.3).
  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') return;
      setLifting(false);
      actor.send({ type: 'BACKGROUND' });
    });
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      leave.current();
      return true;
    });
    return () => {
      app.remove();
      back.remove();
    };
  }, [actor]);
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

  // Under the cover, the screen it lifts onto.
  const shown = paused ? resumeTo : phase;
  const explaining = shown === 'explaining' || shown === 'finishing' || shown === 'results';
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
    if (key === 'Escape') askToLeave();
    if (key === 'Enter' && explaining) goOn();
  });

  const item = questions[index];
  if (!item) return null;
  const renderer = rendererOf(item);
  const onePage = largeText || tallId === item.id;
  const given = answers[index];
  // The result reaches the header at the reveal, not at the tap.
  const scored = phase === 'locked' ? answers.slice(0, -1) : answers;
  const limitMs = limitOf({ questions, index, timer });
  const factor = timerFactor[timer];
  const header = (
    <SessionHeader
      onLeave={askToLeave}
      total={questions.length}
      marks={scored.map(({ grade }) => (grade.status === 'correct' ? 'correct' : 'incorrect'))}
      domain={item.domain}
      clock={
        limitMs === null
          ? undefined
          : {
              remaining,
              limitMs,
              factor: factor === 1.5 || factor === 2 ? factor : undefined,
              paused: waiting || paused,
              stoppedMs,
            }
      }
      points={pointsOf(scored, questions, scoring)}
    />
  );
  const { category } = domainOf(item.domain);
  const seconds = Math.ceil((stoppedMs ?? 0) / 1000);
  const at = { at: index + 1, total: questions.length };
  const cover = paused && (
    <PauseCover
      category={category}
      line={
        explaining
          ? t('pause.line.explaining', at)
          : limitMs === null
            ? t('pause.line.untimed', at)
            : t(wasRestored ? 'pause.line.restored' : 'pause.line.timed', {
                ...at,
                count: seconds,
              })
      }
      lifting={lifting}
      land={!leaving}
      onResume={lift}
      onLifted={lifted}
    />
  );
  // Out of the screen reader's reach while covered.
  const covered = paused && !lifting;
  const hidden = {
    accessibilityElementsHidden: covered,
    importantForAccessibility: covered ? 'no-hide-descendants' : 'auto',
  } as const;
  const countdown = shown === 'intro' ? 3 : introNumbers[phase];
  if (countdown !== undefined) {
    return (
      <View style={styles.root(category)}>
        {header}
        <View style={styles.body}>
          <View {...hidden} style={styles.body}>
            <Intro title={title} count={questions.length} at={countdown} domain={item.domain} />
          </View>
          {cover}
        </View>
      </View>
    );
  }
  const answerZone = (
    <renderer.Answers
      item={item}
      given={given?.answer}
      revealed={shown === 'revealing'}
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
    <KeyboardAvoidingView behavior="padding" style={styles.root(category)}>
      {header}
      <View style={styles.body}>
        <View {...hidden} style={styles.body}>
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
              landing={resumes.question}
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
                note={
                  given?.answer ? renderer.answerNote?.(item, given.answer, tunables) : undefined
                }
                {...item.explanation}
                onLayout={showResult}
                style={!onePage && styles.low}
                landing={resumes.explanation}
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
        </View>
        {cover}
      </View>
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
  body: { flex: 1 },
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

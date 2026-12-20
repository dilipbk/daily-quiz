import type { SessionQuestion } from '@repo/contracts';
import type { MvpTunables } from '@repo/quiz-engine';
import { useMachine } from '@xstate/react';
import { useRef, useState } from 'react';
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
import { rendererOf } from '../../question-types';
import { LeaveHeader } from './leave-header';
import { sessionMachine, type GivenAnswer } from './session-machine';

interface QuestionScreenProps {
  /** At least one, each of a type with a renderer. */
  questions: readonly SessionQuestion[];
  tunables: MvpTunables;
  onLeave: () => void;
  /** At See results, with every answer. */
  onFinish: (answers: readonly GivenAnswer[]) => void;
}

/**
 * A question and its answers, then its result and explanation (§9.2). The answers are pinned in
 * thumb reach; at the accessibility text sizes (ADR 0115), or when they would leave the question
 * too little room, the page is one scroll.
 */
export function QuestionScreen({ questions, tunables, onLeave, onFinish }: QuestionScreenProps) {
  const { t } = useTranslation();
  const largeText = useLargeText();
  const { height } = useWindowDimensions();
  const [tallId, setTallId] = useState<string>();
  const reduceMotion = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const [snapshot, send] = useMachine(sessionMachine, { input: { questions, tunables } });
  const { index, answers } = snapshot.context;

  const explaining = snapshot.matches('explaining');
  const last = index === questions.length - 1;
  const goOn = () => {
    if (last) onFinish(answers);
    else send({ type: 'NEXT' });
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
  const answerZone = (
    <renderer.Answers
      item={item}
      given={given?.answer}
      revealed={snapshot.matches('revealing')}
      tunables={tunables}
      onSubmit={(answer) => {
        send({ type: 'SUBMIT', answer });
      }}
    />
  );
  const showResult = ({ nativeEvent }: LayoutChangeEvent) => {
    scroll.current?.scrollTo({ y: nativeEvent.layout.y, animated: !reduceMotion });
  };
  return (
    // The pinned answers and Check answer ride above the keyboard (DS-04 handoff, ADR 0127).
    <KeyboardAvoidingView behavior="padding" style={styles.root(domainOf(item.domain).category)}>
      <LeaveHeader onLeave={onLeave} />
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
            correct={given?.grade.status === 'correct'}
            answer={renderer.answerText(item)}
            picture={renderer.answerPicture?.(item)}
            note={given && renderer.answerNote?.(item, given.answer, tunables)}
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
              if (tall && snapshot.matches('presenting')) setTallId(item.id);
            }}
          >
            {answerZone}
          </Pinned>
        )
      )}
    </KeyboardAvoidingView>
  );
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

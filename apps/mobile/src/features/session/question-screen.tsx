import type { SessionQuestion } from '@repo/contracts';
import type { MvpTunables } from '@repo/quiz-engine';
import { useMachine } from '@xstate/react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import { Button, EmptyState, ExplanationPanel, QuestionView } from '../../design-system/components';
import { useLargeText } from '../../design-system/use-large-text';
import { announce } from '../../lib/a11y/announce';
import { domainOf, type Category } from '../../lib/domains';
import { rendererOf } from '../../question-types';
import { sessionMachine, type GivenAnswer } from './session-machine';

/** shortcut: the score alone, until the result screen (FE-02c). */
function End({ answers, onLeave }: { answers: readonly GivenAnswer[]; onLeave: () => void }) {
  const { t } = useTranslation();
  const correct = answers.filter(({ grade }) => grade.status === 'correct').length;
  const score = t('session.score', { correct, total: answers.length });
  useEffect(() => {
    announce(score);
  }, [score]);
  return (
    <View style={styles.end}>
      <EmptyState title={score} action={{ label: t('session.backToToday'), onPress: onLeave }} />
    </View>
  );
}

interface QuestionScreenProps {
  /** At least one, each of a type with a renderer. */
  questions: readonly SessionQuestion[];
  tunables: MvpTunables;
  onLeave: () => void;
}

/**
 * A question and its answers, then its result and explanation (§9.2). The answers are pinned in
 * thumb reach; at the accessibility text sizes the page is one scroll (ADR 0115).
 */
export function QuestionScreen({ questions, tunables, onLeave }: QuestionScreenProps) {
  const { t } = useTranslation();
  const large = useLargeText();
  const reduceMotion = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const [snapshot, send] = useMachine(sessionMachine, { input: { questions, tunables } });
  const { index, answers } = snapshot.context;

  const item = questions[index];
  const renderer = item && rendererOf(item);
  if (snapshot.matches('finished') || !renderer) return <End answers={answers} onLeave={onLeave} />;

  const given = answers[index];
  const explaining = snapshot.matches('explaining');
  const answerZone = (
    <renderer.Answers
      item={item}
      given={given?.answer}
      revealed={snapshot.matches('revealing')}
      onSubmit={(answer) => {
        send({ type: 'SUBMIT', answer });
      }}
    />
  );
  const showResult = ({ nativeEvent }: LayoutChangeEvent) => {
    scroll.current?.scrollTo({ y: nativeEvent.layout.y, animated: !reduceMotion });
  };
  return (
    <View style={styles.root(domainOf(item.domain).category)}>
      <View style={styles.header}>
        <Button variant="tertiary" icon="x" iconOnly label={t('session.leave')} onPress={onLeave} />
      </View>
      <ScrollView
        key={item.id}
        ref={scroll}
        testID="question-page"
        contentContainerStyle={styles.content}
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
            {...item.explanation}
            onLayout={showResult}
            style={!large && styles.low}
          />
        )}
        {large && !explaining && answerZone}
      </ScrollView>
      {explaining ? (
        <View style={styles.pinned}>
          <Button
            label={t(index === questions.length - 1 ? 'session.seeResults' : 'session.next')}
            onPress={() => {
              send({ type: 'NEXT' });
            }}
          />
        </View>
      ) : (
        !large && <View style={styles.pinned}>{answerZone}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  root: (category: Category) => ({
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.category[category].tint,
  }),
  end: { flex: 1, paddingTop: rt.insets.top, backgroundColor: theme.colors.bg },
  header: {
    flexDirection: 'row',
    paddingVertical: theme.space.sm,
    paddingHorizontal: theme.space.xs,
  },
  content: {
    flexGrow: 1,
    gap: theme.space.md,
    paddingHorizontal: theme.space.gutterPhone,
    paddingBottom: theme.space.lg,
  },
  // In the answers' place, in thumb reach.
  low: { marginTop: 'auto' },
  pinned: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.gutterPhone,
    paddingBottom: rt.insets.bottom + theme.space.md,
  },
}));

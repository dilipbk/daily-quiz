import { sessionXp } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { ErrorState } from '../../design-system/components';
import { useTimerSetting } from '../../lib/timer-setting';
import { completionOf, enqueue, gameRules, useFinished } from '../sync';
import { LoadError, LoadState } from './load-state';
import { cachedSession, globalDailySetQuery, type GlobalDailySession } from './queries';
import { QuestionScreen } from './question-screen';
import { ResultScreen } from './result-screen';
import type { GivenAnswer } from './session-machine';

function Play({ session, onLeave }: { session: GlobalDailySession; onLeave: () => void }) {
  const [startedAt] = useState(Date.now);
  const query = useQuery(globalDailySetQuery(session));
  // As the session starts: a change of setting mid-quiz waits for the next one.
  const setting = useTimerSetting();
  const [timer] = useState(setting);
  // Held, as the session is, so a dropped cache doesn't restart the quiz.
  const [set, setSet] = useState(query.data);
  if (!set && query.data) setSet(query.data);
  if (!set) {
    return (
      <View style={styles.safe}>
        <LoadState query={query} onClose={onLeave} />
      </View>
    );
  }
  const { questions } = set;
  const [first] = questions;
  if (!first) {
    return (
      <View style={styles.safe}>
        <LoadError
          onRetry={() => {
            void query.refetch();
          }}
          onClose={onLeave}
        />
      </View>
    );
  }
  const finish = (answers: readonly GivenAnswer[]) => {
    const { completion, creditedDate } = completionOf(answers, startedAt);
    const marks = answers.map(({ grade }) => grade.status === 'correct');
    enqueue({
      sessionId: session.id,
      completion,
      date: session.date,
      creditedDate,
      domain: first.domain,
      marks,
      elapsedMs: answers.reduce((sum, { elapsedMs }) => sum + elapsedMs, 0),
      xp: sessionXp(
        {
          source: 'global_daily',
          mode: 'standard',
          correctAnswers: marks.filter(Boolean).length,
          totalQuestions: answers.length,
        },
        gameRules(),
      ),
    });
  };
  return (
    <QuestionScreen
      questions={questions}
      tunables={set.rules.tunables}
      scoring={set.rules.scoring}
      timer={timer}
      onLeave={onLeave}
      onFinish={finish}
    />
  );
}

/**
 * A quiz from its session: loading, what went wrong, the questions (§9.2), then its result, which
 * is all a finished session shows. The session is held from the start. One this device doesn't
 * have can't be asked for, so there is only a way out.
 */
export function PlayScreen({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const [session] = useState(() => cachedSession(sessionId));
  const finished = useFinished().find((daily) => daily.sessionId === sessionId);
  const leave = () => {
    router.dismissTo('/');
  };
  if (finished) return <ResultScreen daily={finished} onLeave={leave} />;
  if (session) return <Play session={session} onLeave={leave} />;
  return (
    <View style={styles.safe}>
      <ErrorState
        title={t('session.error.title')}
        action={{ label: t('errorState.close'), onPress: leave }}
      />
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  safe: {
    flex: 1,
    paddingTop: rt.insets.top,
    paddingBottom: rt.insets.bottom,
    backgroundColor: theme.colors.bg,
  },
}));

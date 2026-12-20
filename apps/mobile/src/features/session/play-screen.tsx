import type { QuestionSet, Session } from '@repo/contracts';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { ErrorState } from '../../design-system/components';
import { deviceToday } from '../../lib/local-day';
import { useTimerSetting } from '../../lib/timer-setting';
import { saveFinished, useFinished } from './finished';
import { LoadError, LoadState } from './load-state';
import { cachedSession, globalDailySetQuery, type GlobalDailySession } from './queries';
import { QuestionScreen } from './question-screen';
import { ResultScreen } from './result-screen';
import type { GivenAnswer } from './session-machine';

/** A Global Daily's set comes on its own; every other session carries its set. */
function Play({ session, onLeave }: { session: Session; onLeave: () => void }) {
  if (session.source === 'global_daily') return <GlobalDaily session={session} onLeave={onLeave} />;
  // shortcut: an unranked quiz is not kept or sent yet; FE-07's outbox and FE-12's result follow.
  return <Quiz session={session} set={session.set} onLeave={onLeave} onFinish={onLeave} />;
}

function GlobalDaily({ session, onLeave }: { session: GlobalDailySession; onLeave: () => void }) {
  const query = useQuery(globalDailySetQuery(session));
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
  const finish = (answers: readonly GivenAnswer[]) => {
    saveFinished({
      sessionId: session.id,
      date: session.date,
      creditedDate: deviceToday(),
      domain: set.questions[0]?.domain ?? '',
      marks: answers.map(({ grade }) => grade.status === 'correct'),
      elapsedMs: answers.reduce((sum, { elapsedMs }) => sum + elapsedMs, 0),
    });
  };
  return (
    <Quiz
      session={session}
      set={set}
      onLeave={onLeave}
      onRetry={() => {
        void query.refetch();
      }}
      onFinish={finish}
    />
  );
}

interface QuizProps {
  session: Session;
  set: QuestionSet;
  onLeave: () => void;
  onRetry?: () => void;
  onFinish: (answers: readonly GivenAnswer[]) => void;
}

function Quiz({ session, set, onLeave, onRetry, onFinish }: QuizProps) {
  const { t } = useTranslation();
  // As the session starts: a change of setting mid-quiz waits for the next one.
  const setting = useTimerSetting();
  const [timer] = useState(setting);
  if (set.questions.length === 0) {
    return (
      <View style={styles.safe}>
        <LoadError onRetry={onRetry ?? onLeave} onClose={onLeave} />
      </View>
    );
  }
  return (
    <QuestionScreen
      title={t(session.source === 'daily_5' ? 'today.daily5.title' : 'session.intro.title')}
      questions={set.questions}
      tunables={set.rules.tunables}
      scoring={set.rules.scoring}
      timer={timer}
      onLeave={onLeave}
      onFinish={onFinish}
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

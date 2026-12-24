import type { QuestionSet, Session } from '@repo/contracts';
import { sessionXp } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { ErrorState } from '../../design-system/components';
import { useTimerSetting } from '../../lib/timer-setting';
import { deviceToday } from '../../lib/local-day';
import { completionOf, enqueue, gameRules, useFinished, type FinishedDaily } from '../sync';
import { LoadError, LoadState } from './load-state';
import {
  cachedSession,
  globalDailySetQuery,
  resultOfSession,
  type GlobalDailySession,
} from './queries';
import { QuestionScreen } from './question-screen';
import { ResultScreen, type PracticeResult } from './result-screen';
import { regraded, type GivenAnswer } from './session-machine';
import { dropProgress, readProgress, saveProgress } from './session-progress';

interface PlayProps {
  session: Session;
  /** The finished daily this replays for practice: nothing is saved or sent (ADR 0125). */
  practiceOf?: FinishedDaily;
  onLeave: () => void;
}

/** A Global Daily's set comes on its own; every other session carries its set. */
function Play({ session, practiceOf, onLeave }: PlayProps) {
  if (session.source === 'global_daily')
    return <GlobalDaily session={session} practiceOf={practiceOf} onLeave={onLeave} />;
  if (session.set.questions.length === 0) {
    return (
      <View style={styles.safe}>
        <LoadError onRetry={onLeave} onClose={onLeave} />
      </View>
    );
  }
  if (session.source === 'daily_5')
    return <Daily session={session} set={session.set} onLeave={onLeave} />;
  // shortcut: a quiz is neither kept nor sent; keep it once the outbox takes every source.
  return <Quiz set={session.set} onLeave={onLeave} />;
}

function GlobalDaily({
  session,
  practiceOf,
  onLeave,
}: PlayProps & { session: GlobalDailySession }) {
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
  if (set.questions.length === 0) {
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
  return <Daily session={session} set={set} practiceOf={practiceOf} onLeave={onLeave} />;
}

/** Either daily set: its place is saved as it is played, and its completion sent once. */
function Daily({
  session,
  set,
  practiceOf,
  onLeave,
}: PlayProps & { session: Extract<Session, { date: string }>; set: QuestionSet }) {
  const { t } = useTranslation();
  const [saved] = useState(() => (practiceOf ? undefined : readProgress(session.id)));
  const [mountedAt] = useState(Date.now);
  // Practice's result lives here, and is gone once it closes.
  const [practiced, setPracticed] = useState<PracticeResult>();
  // As the session starts: a change of setting mid-quiz waits for the next one.
  const setting = useTimerSetting();
  const [timer] = useState(saved?.timer ?? setting);
  const { questions } = set;
  // A record that no longer fits the set starts the quiz again, and the first save replaces it.
  const restored =
    saved &&
    saved.index < questions.length &&
    regraded(questions, set.rules.tunables, saved.answers).length ===
      saved.index + (saved.phase === 'explaining' ? 1 : 0)
      ? saved
      : undefined;
  if (practiced) return <ResultScreen daily={practiced} onLeave={onLeave} />;
  const startedAt = restored?.startedAt ?? mountedAt;
  const finish = (answers: readonly GivenAnswer[]) => {
    const marks = answers.map(({ grade }) => grade.status === 'correct');
    const elapsedMs = answers.reduce((sum, { elapsedMs }) => sum + elapsedMs, 0);
    if (practiceOf) {
      setPracticed({ marks, elapsedMs });
      return;
    }
    const { completion, creditedDate } = completionOf(answers, startedAt);
    enqueue({
      sessionId: session.id,
      source: session.source,
      completion,
      date: session.date,
      creditedDate,
      domain: questions[0]?.domain ?? '',
      marks,
      elapsedMs,
      xp: sessionXp(
        {
          source: session.source,
          mode: 'standard',
          correctAnswers: marks.filter(Boolean).length,
          totalQuestions: answers.length,
        },
        gameRules(),
      ),
    });
    dropProgress(session.id);
  };
  // A daily left on screen past its midnight can be finished, but not resumed.
  const closed = () => deviceToday() !== session.date;
  return (
    <QuestionScreen
      title={t(session.source === 'daily_5' ? 'today.daily5.title' : 'session.intro.title')}
      questions={questions}
      tunables={set.rules.tunables}
      scoring={set.rules.scoring}
      timer={timer}
      restored={restored}
      exitMessage={() =>
        practiceOf
          ? { body: t('exit.body.practice'), destructive: true }
          : closed()
            ? { body: t('exit.body.dailyClosed'), destructive: true }
            : { body: t('exit.body.daily'), destructive: false }
      }
      onLeave={() => {
        if (closed()) dropProgress(session.id);
        onLeave();
      }}
      onProgress={
        practiceOf
          ? undefined
          : (progress) => {
              saveProgress({
                v: 1,
                sessionId: session.id,
                source: session.source,
                date: session.date,
                startedAt,
                ...progress,
                savedAt: Date.now(),
              });
            }
      }
      onFinish={finish}
    />
  );
}

function Quiz({ set, onLeave }: { set: QuestionSet; onLeave: () => void }) {
  const { t } = useTranslation();
  // As the session starts: a change of setting mid-quiz waits for the next one.
  const setting = useTimerSetting();
  const [timer] = useState(setting);
  // Its result lives here, as practice's does, and is gone once it closes.
  const [result, setResult] = useState<PracticeResult>();
  const title = t('session.intro.title');
  if (result) return <ResultScreen daily={result} kind={title} onLeave={onLeave} />;
  return (
    <QuestionScreen
      title={title}
      questions={set.questions}
      tunables={set.rules.tunables}
      scoring={set.rules.scoring}
      timer={timer}
      exitMessage={() => ({ body: t('exit.body.notSaved'), destructive: true })}
      onLeave={onLeave}
      onFinish={(answers) => {
        setResult({
          marks: answers.map(({ grade }) => grade.status === 'correct'),
          elapsedMs: answers.reduce((sum, { elapsedMs }) => sum + elapsedMs, 0),
        });
      }}
    />
  );
}

/**
 * A quiz from its session: loading, what went wrong, the questions (§9.2), then its result, which
 * is all a finished session shows, unless it is replayed for practice (DLY-03). The session is held
 * from the start. One this device doesn't have can't be asked for, so there is only a way out.
 */
export function PlayScreen({ sessionId, replay = false }: { sessionId: string; replay?: boolean }) {
  const router = useRouter();
  const { t } = useTranslation();
  const [session] = useState(() => cachedSession(sessionId));
  const finished = useFinished().find((daily) => daily.sessionId === sessionId);
  const leave = () => {
    router.dismissTo('/');
  };
  // Held, so the replay's own finish can't turn it into the kept result.
  const [practiceOf] = useState(
    // shortcut: only the Global Daily is replayed; the Daily 5's replay comes with FE-12.
    replay && finished?.source === 'global_daily' ? finished : undefined,
  );
  const result = finished ?? (replay ? undefined : resultOfSession(session));
  if (result && !practiceOf) {
    const source = finished?.source ?? session?.source;
    const kind = source === 'daily_5' ? t('today.daily5.title') : undefined;
    return <ResultScreen daily={result} kind={kind} onLeave={leave} />;
  }
  // A replay of a daily not finished here must not play, and save, the daily itself.
  if (session && (practiceOf || !replay))
    return <Play session={session} practiceOf={practiceOf} onLeave={leave} />;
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

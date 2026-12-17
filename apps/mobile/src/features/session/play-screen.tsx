import type { DailySet } from '@repo/contracts';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { rendererOf } from '../../question-types';
import { LoadError, LoadState } from './load-state';
import { cachedSession, globalDailySetQuery, type GlobalDailySession } from './queries';
import { QuestionScreen } from './question-screen';

function Play({ session, onLeave }: { session: GlobalDailySession; onLeave: () => void }) {
  const query = useQuery(globalDailySetQuery(session));
  if (!query.data) {
    return (
      <View style={styles.safe}>
        <LoadState query={query} onClose={onLeave} />
      </View>
    );
  }
  return <Questions set={query.data} onLeave={onLeave} />;
}

function Questions({ set, onLeave }: { set: DailySet; onLeave: () => void }) {
  // shortcut: skips the types with no renderer, until FE-04 draws the last of them.
  const questions = set.questions.filter(rendererOf);
  if (questions.length === 0) {
    return (
      <View style={styles.safe}>
        <LoadError onRetry={onLeave} />
      </View>
    );
  }
  return <QuestionScreen questions={questions} tunables={set.rules.tunables} onLeave={onLeave} />;
}

/** A quiz from its session: loading, what went wrong, then the questions (§9.2). */
export function PlayScreen({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  // Once, so a session that leaves the cache during play doesn't end the quiz.
  const [session, setSession] = useState(() => cachedSession(sessionId));
  const leave = () => {
    router.dismissTo('/');
  };
  if (session) return <Play session={session} onLeave={leave} />;
  return (
    <View style={styles.safe}>
      <LoadError
        onRetry={() => {
          setSession(cachedSession(sessionId));
        }}
        onClose={leave}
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

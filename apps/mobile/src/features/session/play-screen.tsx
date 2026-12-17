import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { ErrorState } from '../../design-system/components';
import { rendererOf } from '../../question-types';
import { LoadError, LoadState } from './load-state';
import { cachedSession, globalDailySetQuery, type GlobalDailySession } from './queries';
import { QuestionScreen } from './question-screen';

function Play({ session, onLeave }: { session: GlobalDailySession; onLeave: () => void }) {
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
  // shortcut: skips the types with no renderer, until every type is drawn.
  const questions = set.questions.filter(rendererOf);
  if (questions.length === 0) {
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
  return <QuestionScreen questions={questions} tunables={set.rules.tunables} onLeave={onLeave} />;
}

/**
 * A quiz from its session: loading, what went wrong, then the questions (§9.2). The session is held
 * from the start. One this device doesn't have can't be asked for, so there is only a way out.
 */
export function PlayScreen({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const [session] = useState(() => cachedSession(sessionId));
  const leave = () => {
    router.dismissTo('/');
  };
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

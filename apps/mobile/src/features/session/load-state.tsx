import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { ErrorState, Skeleton, useSlowLoad } from '../../design-system/components';
import { useOnline } from '../../lib/api/online';
import { LeaveHeader } from './leave-header';

/**
 * What stands in for a quiz with no data yet: the skeleton, then what went wrong (§9.2, EXP-05).
 * `onClose` is given on the quiz's own screen, which has no other way out.
 */
export function LoadState({ query, onClose }: { query: UseQueryResult; onClose?: () => void }) {
  const online = useOnline();
  const [attempt, setAttempt] = useState(0);
  const loading = query.fetchStatus === 'fetching';
  const stage = useSlowLoad(loading, attempt);
  const retry = () => {
    setAttempt(attempt + 1);
    void query.refetch();
  };
  if (loading && stage !== 'timedOut') {
    return (
      <>
        {onClose && <LeaveHeader onLeave={onClose} />}
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          style={styles.root}
          contentContainerStyle={styles.content}
        >
          <Skeleton shape={onClose ? 'quiz' : 'card'} slow={stage} onRetry={retry} />
        </ScrollView>
      </>
    );
  }
  return <LoadError offline={!online} onRetry={retry} onClose={onClose} />;
}

interface LoadErrorProps {
  offline?: boolean;
  onRetry: () => void;
  onClose?: (() => void) | undefined;
}

export function LoadError({ offline, onRetry, onClose }: LoadErrorProps) {
  const { t } = useTranslation();
  return (
    <ErrorState
      title={t(offline ? 'session.error.offlineTitle' : 'session.error.title')}
      body={t(offline ? 'session.error.offlineBody' : 'session.error.body')}
      action={{ label: t('errors.retry'), onPress: onRetry }}
      onClose={onClose}
    />
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: { padding: theme.space.gutterPhone },
}));

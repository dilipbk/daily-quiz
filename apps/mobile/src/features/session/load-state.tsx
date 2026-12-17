import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { ErrorState, Skeleton, useSlowLoad } from '../../design-system/components';
import { useOnline } from '../../lib/api/online';

/** What stands in for a quiz with no data yet: the skeleton, then what went wrong (§9.2, EXP-05). */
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
      <View style={styles.root}>
        <Skeleton shape="card" slow={stage} onRetry={retry} />
      </View>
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
  root: { flex: 1, padding: theme.space.gutterPhone, backgroundColor: theme.colors.bg },
}));

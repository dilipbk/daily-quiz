import { optimisticStreak } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, ResultSummary } from '../../design-system/components';
import type { FinishedDaily } from './finished';
import { progressQuery } from './queries';

/** A finished daily's result, with one way out until FE-16 (§9.3). */
export function ResultScreen({ daily, onLeave }: { daily: FinishedDaily; onLeave: () => void }) {
  const { t } = useTranslation();
  const { data } = useQuery(progressQuery());
  const streak = data && optimisticStreak(data.streak, daily.creditedDate);
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <ResultSummary
          kind={t('results.kindGlobalDaily')}
          marks={daily.marks}
          elapsedMs={daily.elapsedMs}
          streak={streak}
        />
      </ScrollView>
      <View style={styles.pinned}>
        <Button label={t('results.backToToday')} onPress={onLeave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  root: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bg,
  },
  content: { padding: theme.space.gutterPhone },
  pinned: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.gutterPhone,
    paddingBottom: rt.insets.bottom + theme.space.lg,
  },
}));

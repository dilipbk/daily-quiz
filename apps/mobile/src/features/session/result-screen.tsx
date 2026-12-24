import { optimisticStreak } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, ResultSummary } from '../../design-system/components';
import type { FinishedDaily } from '../sync';
import { progressQuery } from './queries';

/** A Practice replay's result: it earns no XP, counts for no streak and is never sent (17.15). */
export type PracticeResult = Pick<FinishedDaily, 'marks' | 'elapsedMs'>;

/** A daily finished on another device: the server keeps no time taken. */
export type ResultElsewhere = Pick<FinishedDaily, 'marks' | 'creditedDate'>;

/** A finished daily's result, or a practice's, with one way out (§9.3). */
export function ResultScreen({
  daily,
  kind,
  onLeave,
}: {
  daily: FinishedDaily | PracticeResult | ResultElsewhere;
  /** The quiz's name; the Global Daily's by default. */
  kind?: string;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const { data } = useQuery(progressQuery());
  const streak =
    data && 'creditedDate' in daily ? optimisticStreak(data.streak, daily.creditedDate) : undefined;
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <ResultSummary
          kind={kind ?? t('results.kindGlobalDaily')}
          marks={daily.marks}
          elapsedMs={'elapsedMs' in daily ? daily.elapsedMs : undefined}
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

import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { EmptyState } from '../../design-system/components';
import { useLanding } from '../../lib/a11y/use-landing';
import type { FinishedDaily } from './finished';

/** shortcut: the score alone, until ResultSummary is built in this ticket's next step. */
export function ResultScreen({ daily, onLeave }: { daily: FinishedDaily; onLeave: () => void }) {
  const { t } = useTranslation();
  const correct = daily.marks.filter(Boolean).length;
  const score = t('session.score', { correct, total: daily.marks.length });
  return (
    <View style={styles.root}>
      <EmptyState
        title={score}
        titleRef={useLanding(score)}
        action={{ label: t('session.backToToday'), onPress: onLeave }}
      />
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  root: { flex: 1, paddingTop: rt.insets.top, backgroundColor: theme.colors.bg },
}));

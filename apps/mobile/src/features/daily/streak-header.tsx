import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { StatusTag, StreakFlame, type StreakState, Text } from '../../design-system/components';
import { useChromeSize } from '../../design-system/use-large-text';
import { useOptimisticProgress } from '../sync';
import { useLocalDay } from './use-local-day';

function FrozenTag() {
  const { t } = useTranslation();
  return <StatusTag icon="snow" label={t('today.streak.frozenTag')} />;
}

/**
 * The streak in Today's header (DS-03 12.1): one image whose words say the count and whether
 * today is played. A daily waiting in the outbox counts before the server has it (STK-02).
 */
export function StreakHeader() {
  const { date } = useLocalDay();
  const progress = useOptimisticProgress(date);
  if (!progress) return null;
  const { streak } = progress;
  const played = streak.lastCreditedDate === date;
  const state = played ? 'lit' : streak.status === 'frozen' ? 'frozen' : 'inactive';
  return <StreakChip count={streak.current} state={state} />;
}

/** The chip StreakHeader draws, from its count and state alone: the gallery draws it too. */
export function StreakChip({ count, state }: { count: number; state: StreakState }) {
  const { t } = useTranslation();
  const flameSize = useChromeSize(18);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t(`today.streak.${state}`, { count })}
      style={styles.chip}
    >
      <StreakFlame size={flameSize} state={state} />
      <Text variant="footnote" weight={500} chrome style={styles.count}>
        {t('today.streak.count', { count })}
      </Text>
      {state === 'frozen' && <FrozenTag />}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    minHeight: 32,
    paddingLeft: theme.space.sm,
    paddingRight: theme.space.md,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radius.sm,
  },
  count: { fontVariant: ['tabular-nums'] },
}));

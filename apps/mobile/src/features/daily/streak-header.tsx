import { optimisticStreak } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { StatusTag, StreakFlame, Text } from '../../design-system/components';
import { useChromeSize } from '../../design-system/use-large-text';
import { progressQuery, useFinished } from '../session';
import { useLocalDay } from './use-local-day';

function FrozenTag() {
  const { t } = useTranslation();
  return <StatusTag icon="snow" label={t('today.streak.frozenTag')} />;
}

/**
 * The streak in Today's header (DS-03 12.1): one image whose words say the count and whether
 * today is played. A daily finished here counts before the server has it (STK-02).
 */
export function StreakHeader() {
  const { t } = useTranslation();
  const { date } = useLocalDay();
  const { data } = useQuery(progressQuery());
  const daily = useFinished().find((kept) => kept.creditedDate === date);
  const flameSize = useChromeSize(18);
  if (!data) return null;
  const { streak } = data;
  const played = daily !== undefined || streak.lastCreditedDate === date;
  const count = daily ? optimisticStreak(streak, daily.creditedDate) : streak.current;
  const state = played ? 'lit' : streak.status === 'frozen' ? 'frozen' : 'inactive';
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

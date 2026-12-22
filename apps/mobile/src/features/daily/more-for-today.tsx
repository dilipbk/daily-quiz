import { useQuery } from '@tanstack/react-query';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { type HostInstance, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Text } from '../../design-system/components';
import { Daily5Card } from './daily5-card';
import { GoalCard } from './goal-card';
import { progressQuery } from '../session';
import { daily5SessionQuery } from './queries';

/** §9.1 items 4 and 5 under one heading, which shows only over something. */
export function MoreForToday({
  date,
  headingRef,
}: {
  date: string;
  headingRef?: Ref<HostInstance>;
}) {
  const { t } = useTranslation();
  const daily5 = useQuery(daily5SessionQuery(date));
  const progress = useQuery(progressQuery());
  if (!daily5.data && !progress.data) return null;
  return (
    <View style={styles.section}>
      <Text ref={headingRef} variant="headline" weight={700} accessibilityRole="header">
        {t('today.more')}
      </Text>
      <Daily5Card date={date} />
      <GoalCard date={date} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  section: { gap: theme.space.sm },
}));

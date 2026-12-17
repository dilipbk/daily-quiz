import { localDateOf } from '@repo/game-rules';
import { focusManager, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, Text } from '../../design-system/components';
import { globalDailySessionQuery, LoadState } from '../session';
import { OfflineNotice } from '../shell';

const today = () => localDateOf(Date.now(), Intl.DateTimeFormat().resolvedOptions().timeZone);
const onFocus = (onChange: () => void) => focusManager.subscribe(onChange);

/** shortcut: a heading and a button where the Global Daily's card goes, until it is built. */
export function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // The date can change while the app is away.
  const query = useQuery(globalDailySessionQuery(useSyncExternalStore(onFocus, today, today)));
  const session = query.data;
  if (!session) return <LoadState query={query} />;
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      <OfflineNotice />
      <Text variant="title1" accessibilityRole="header">
        {t('today.title')}
      </Text>
      <Button
        icon="play"
        label={t('today.play')}
        onPress={() => {
          // Not `push`: a double tap would open two.
          router.navigate(`/play/${session.id}`);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: { gap: theme.space.lg, padding: theme.space.gutterPhone },
}));

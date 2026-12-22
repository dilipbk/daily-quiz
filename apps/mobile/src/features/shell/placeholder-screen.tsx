import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useHeaderDivider } from './navigation';
import { OfflineNotice } from './offline-notice';

/** Stands in for a tab's screen until its ticket builds it. */
export function PlaceholderScreen({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const onScroll = useHeaderDivider();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      onScroll={onScroll}
      scrollEventThrottle={16}
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      <OfflineNotice />
      <Text style={styles.body}>{t('placeholder.body')}</Text>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: { gap: theme.space.lg, padding: theme.space.gutterPhone },
  body: { ...theme.type.body, color: theme.colors.textSecondary },
}));

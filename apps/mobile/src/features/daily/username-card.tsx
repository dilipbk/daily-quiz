import { endpoints, type Profile } from '@repo/contracts';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeOut, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button, Text } from '../../design-system/components';
import { api } from '../../lib/api';
import { i18n } from '../../lib/i18n';
import { queryClient } from '../../lib/api/query-client';
import { useFinished } from '../session';
import { showToast } from '../shell';
import { profileQuery } from '../account';

/** "Keep this name": saving the generated name marks it chosen on every device (ADR 0131). */
async function keepName(profile: Profile) {
  queryClient.setQueryData(profileQuery().queryKey, { ...profile, usernameChosen: true });
  try {
    await api.call(endpoints.updateProfile, { body: { username: profile.username } });
  } catch {
    // The card comes back, so the player can try again.
    queryClient.setQueryData(profileQuery().queryKey, profile);
    showToast({ kind: 'error', icon: 'alert', message: i18n.t('username.saveFailed') });
  }
}

/**
 * The generated name, offered after the player's first finished quiz until they keep it or
 * change it (DS-04 1.3, ONB-07). `onKept` moves the screen reader on as it leaves.
 */
export function UsernameCard({ onKept }: { onKept: () => void }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const { data } = useQuery(profileQuery());
  const played = useFinished().length > 0;
  if (!data || data.usernameChosen || !played) return null;
  const { ms } = theme.motion.base;
  return (
    <Animated.View
      exiting={FadeOut.duration(reduceMotion ? Math.min(ms, 150) : ms).reduceMotion(
        ReduceMotion.Never,
      )}
      style={styles.card}
    >
      <Text variant="footnote" weight={600} color={theme.colors.textSecondary}>
        {t('today.username.section')}
      </Text>
      <Text variant="headline" accessibilityRole="header">
        {t('today.username.title', { username: data.username })}
      </Text>
      <Text variant="callout" color={theme.colors.textSecondary}>
        {t('today.username.body')}
      </Text>
      <View style={styles.actions}>
        <Button
          variant="tertiary"
          align="start"
          label={t('today.username.change')}
          onPress={() => {
            router.navigate('/username');
          }}
        />
        <Button
          variant="tertiary"
          align="start"
          label={t('today.username.keep')}
          onPress={() => {
            onKept();
            void keepName(data);
          }}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  card: {
    gap: theme.space.xs,
    padding: theme.space.lg,
    ...theme.cutPaper.card,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.highContrast ? 2 : 0,
    borderColor: theme.colors.border,
  },
  actions: {
    flexDirection: rt.fontScale >= 1.5 ? 'column' : 'row',
    gap: theme.space.sm,
    marginTop: theme.space.sm,
  },
}));

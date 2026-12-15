import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { reportError } from '../reporter';
import { messageKeyFor } from './message-key';

/** Every route file exports this (§18.6). A plain view until the design system's ErrorState replaces it. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <View style={styles.root}>
      <Text accessibilityRole="alert" style={styles.message}>
        {t(messageKeyFor(error))}
      </Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={styles.button}>
        <Text style={styles.buttonText}>{t('errors.retry')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    justifyContent: 'center',
    gap: theme.space.xl,
    padding: theme.space.xl,
    backgroundColor: theme.colors.bg,
  },
  message: { ...theme.type.body, color: theme.colors.textPrimary, textAlign: 'center' },
  button: {
    minHeight: theme.size.buttonM,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.space.xl,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.brand,
  },
  buttonText: { ...theme.type.headline, color: theme.colors.brandContrast },
}));

import { Link } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export { ErrorBoundary } from '../lib/errors/error-boundary';

export default function NotFoundRoute() {
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: t('notFound.title') }} />
      <Text style={styles.body}>{t('notFound.body')}</Text>
      <Link href="/" accessibilityRole="link" style={styles.link}>
        {t('notFound.home')}
      </Link>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.space.lg,
    padding: theme.space.xl,
    backgroundColor: theme.colors.bg,
  },
  body: { ...theme.type.body, color: theme.colors.textPrimary },
  link: {
    ...theme.type.headline,
    color: theme.colors.textPrimary,
    minHeight: theme.size.targetAndroid,
    padding: theme.space.md,
    textDecorationLine: 'underline',
  },
}));

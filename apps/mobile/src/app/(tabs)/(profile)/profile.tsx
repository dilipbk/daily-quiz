import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native-unistyles';

import { UsernameCard } from '../../../features/daily';
import { PlaceholderScreen, ToastHost } from '../../../features/shell';
import { env } from '../../../lib/env';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function ProfileRoute() {
  const { t } = useTranslation();
  return (
    <>
      <PlaceholderScreen>
        <UsernameCard />
        {env.appEnv !== 'production' && (
          <Link href="/dev" accessibilityRole="link" style={styles.link}>
            {t('profile.developer')}
          </Link>
        )}
      </PlaceholderScreen>
      <ToastHost />
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  link: {
    ...theme.type.headline,
    color: theme.colors.textPrimary,
    minHeight: theme.size.targetAndroid,
    paddingVertical: theme.space.md,
    textDecorationLine: 'underline',
  },
}));

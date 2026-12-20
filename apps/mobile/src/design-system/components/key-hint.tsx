import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from './text';

/** The keys for a choice, shown once a hardware keyboard is in use (DS-04 decision 19). */
export function KeyHint({ count }: { count: number }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  return (
    <Text variant="footnote" color={theme.colors.textSecondary}>
      {t('session.keys.hint', { count })}
    </Text>
  );
}

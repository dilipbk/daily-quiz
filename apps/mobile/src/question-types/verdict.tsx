import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Icon, Text } from '../design-system/components';
import { useChromeSize } from '../design-system/use-large-text';

/**
 * The result in a word above the answers, where the answers don't carry it in words: an ordering's
 * rows (DS-04 decision 40), and any type whose time ran out, in ink, not as an error (decision 22).
 */
export function Verdict({ result }: { result: 'correct' | 'incorrect' | 'timeUp' }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { ink, icon } = (
    {
      correct: { ink: theme.colors.success, icon: 'check' },
      incorrect: { ink: theme.colors.error, icon: 'x' },
      timeUp: { ink: theme.colors.textPrimary, icon: 'clock' },
    } as const
  )[result];
  return (
    <View style={styles.verdict}>
      <Icon name={icon} color={ink} size={useChromeSize(20)} strokeWidth={3} />
      <Text variant="headline" weight={700} color={ink}>
        {t(`answer.${result}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  verdict: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
}));

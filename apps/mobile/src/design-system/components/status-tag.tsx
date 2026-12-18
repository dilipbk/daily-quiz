import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Text } from './text';

/** A state in a word, beside what it qualifies (DS-03 10). Neutral only, until a screen needs another. */
export function StatusTag({ label }: { label: string }) {
  const { colors } = useUnistyles().theme;
  return (
    <View style={styles.tag}>
      <Text variant="caption" weight={700} color={colors.textSecondary}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  tag: {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceSunken,
  },
}));

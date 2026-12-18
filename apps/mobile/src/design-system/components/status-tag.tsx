import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useChromeSize } from '../use-large-text';
import { Icon, type IconName } from './icon';
import { Text } from './text';

/** A state in a word, beside what it qualifies (DS-03 10). Neutral only, until a screen needs another. */
export function StatusTag({ label, icon }: { label: string; icon?: IconName }) {
  const { colors } = useUnistyles().theme;
  const iconSize = useChromeSize(14);
  return (
    <View style={styles.tag}>
      {icon && <Icon name={icon} color={colors.textSecondary} size={iconSize} />}
      <Text variant="caption" weight={700} color={colors.textSecondary}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  tag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceSunken,
  },
}));

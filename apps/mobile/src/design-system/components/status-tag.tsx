import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useChromeSize } from '../use-large-text';
import { Icon, type IconName } from './icon';
import { Text } from './text';

/**
 * A state in a word, beside what it qualifies (DS-03 10). Neutral, or outlined in `color`, such as
 * a paper's ink.
 */
export function StatusTag({
  label,
  icon,
  color,
}: {
  label: string;
  icon?: IconName;
  color?: string;
}) {
  const { colors } = useUnistyles().theme;
  const iconSize = useChromeSize(14);
  const ink = color ?? colors.textSecondary;
  return (
    <View style={[styles.tag, color !== undefined && styles.outline(color)]}>
      {icon && <Icon name={icon} color={ink} size={iconSize} />}
      <Text variant="caption" weight={700} color={ink}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  tag: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceSunken,
  },
  outline: (color: string) => ({
    alignSelf: 'flex-start',
    borderWidth: 2,
    borderColor: color,
    backgroundColor: 'transparent',
  }),
}));

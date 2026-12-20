import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useChromeSize } from '../use-large-text';
import { Text } from './text';

/** The first letters of a username's first two words: `QuietFalcon42` → `QF`, `sam_kim` → `SK`. */
export function initialsOf(username: string) {
  const words = username.match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+/g) ?? [username];
  const letters = words.filter((word) => !/^\d/.test(word));
  return (letters.length > 0 ? letters : words)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

/**
 * A player's initials on a disc (DS-03 13.3). Decorative: the control or line around it names the
 * player. The avatar's drawn parts come with DS-12; until then everyone shows initials.
 */
export function Avatar({ username, size = 40 }: { username: string; size?: number }) {
  const side = useChromeSize(size);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.disc, { width: side, height: side, borderRadius: side / 2 }]}
    >
      <Text variant="caption" weight={700} chrome>
        {initialsOf(username)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  disc: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surfaceSunken,
  },
}));

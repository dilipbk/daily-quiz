import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Text } from './text';

const radius = 15;
const around = 2 * Math.PI * radius;

/**
 * The daily goal's ring (DS-04 `goalRing`): today's XP against the goal, with a tick once met.
 * Decorative: the words beside it say the same.
 */
export function GoalRing({ done, goal }: { done: number; goal: number }) {
  const { theme } = useUnistyles();
  const { colors } = theme;
  const met = done >= goal;
  const filled = Math.min(1, done / goal);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={44} height={44} viewBox="0 0 40 40">
        <Circle cx={20} cy={20} r={radius} fill="none" stroke={colors.track} strokeWidth={5} />
        {theme.highContrast && (
          <Circle cx={20} cy={20} r={18} fill="none" stroke={colors.borderStrong} strokeWidth={1} />
        )}
        {filled > 0 && (
          <Circle
            cx={20}
            cy={20}
            r={radius}
            fill="none"
            stroke={colors.brand}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={`${String(around * filled)} ${String(around)}`}
            transform="rotate(-90 20 20)"
          />
        )}
        {met && (
          <Path
            d="M14.5 20.5l3.8 3.8 7.2-7.8"
            fill="none"
            stroke={colors.textPrimary}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </Svg>
      {!met && (
        <View style={styles.number}>
          <Text variant="caption" weight={700} chrome style={styles.tabular}>
            {String(done)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  number: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
});

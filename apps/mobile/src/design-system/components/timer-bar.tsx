import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { shownMs, type TimerRingProps, warnMs } from './timer-ring';

/**
 * The burn-down shape under the header (DS-03 9.2): no seconds, hidden from the screen reader,
 * because the ring beside it is the one timer. Drawn 8 pt tall and scaled to 6 until the warning.
 */
export function TimerBar({ remaining, limitMs, paused = false }: Omit<TimerRingProps, 'factor'>) {
  const { theme } = useUnistyles();
  const { colors } = theme;
  const stepped = useReducedMotion();

  const scale = useSharedValue(0.75);
  useAnimatedReaction(
    () => (remaining.get() <= warnMs ? 1 : 0.75),
    (now, before) => {
      if (now !== before)
        scale.set(stepped ? now : withTiming(now, { duration: theme.motion.fast.ms }));
    },
    [stepped],
  );
  const trackStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: scale.get() }] }));
  const fillStyle = useAnimatedStyle(() => {
    const ms = remaining.get();
    return {
      backgroundColor: paused ? colors.textSecondary : ms <= warnMs ? colors.warning : colors.brand,
      transform: [{ scaleX: Math.min(1, Math.max(0, shownMs(ms, stepped) / limitMs)) }],
    };
  });

  return (
    <Animated.View
      testID="timer-bar"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, trackStyle]}
    >
      <Animated.View style={[styles.fill, fillStyle]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme) => ({
  track: {
    height: 8,
    overflow: 'hidden',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.track,
    ...(theme.highContrast && { borderWidth: 2, borderColor: theme.colors.borderStrong }),
  },
  fill: { flex: 1, transformOrigin: 'left center' },
}));

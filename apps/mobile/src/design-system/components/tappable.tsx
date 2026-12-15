import { type PropsWithChildren, useState } from 'react';
import { Pressable, type Insets, type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import { haptics, type HapticName } from '../../lib/haptics';

export type TappablePreview = 'pressed' | 'focused';

export interface TappableProps {
  label: string;
  onPress: () => void;
  /** The ink drawn on this surface: the pressed veil is 12% of it. */
  ink: string;
  /** The focus ring, where the theme's own would vanish into the ground. */
  ring?: string;
  role?: 'button' | 'link';
  hint?: string;
  haptic?: HapticName;
  disabled?: boolean;
  busy?: boolean;
  hitSlop?: Insets;
  style?: StyleProp<ViewStyle>;
  /** Gallery only: holds a state still so it can be photographed. */
  preview?: TappablePreview;
}

/** Everything a player can tap: press feedback, the focus ring, the haptic, role and state. */
export function Tappable({
  label,
  onPress,
  ink,
  ring,
  role = 'button',
  hint,
  haptic = 'selection',
  disabled,
  busy,
  hitSlop,
  style,
  preview,
  children,
}: PropsWithChildren<TappableProps>) {
  const reduceMotion = useReducedMotion();
  const [held, setHeld] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const pressed = held || preview === 'pressed';
  const focused = hasFocus || preview === 'focused';

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      // A busy button keeps its focus and its place in the reading order; it only ignores taps.
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => {
        setHeld(true);
      }}
      onPressOut={() => {
        setHeld(false);
      }}
      onFocus={() => {
        setHasFocus(true);
      }}
      onBlur={() => {
        setHasFocus(false);
      }}
      onPress={() => {
        if (busy) return;
        haptics[haptic]();
        onPress();
      }}
    >
      <Animated.View
        style={[
          styles.surface,
          style,
          focused && styles.focused(ring),
          { transform: [{ scale: pressed && !reduceMotion ? 0.98 : 1 }] },
        ]}
      >
        {children}
        {pressed && <View pointerEvents="none" style={styles.veil(ink)} />}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  surface: {
    overflow: 'hidden',
    transitionProperty: 'transform',
    transitionDuration: theme.motion.instant.ms,
  },
  focused: (ring?: string) => ({
    outlineWidth: 3,
    outlineOffset: 3,
    outlineStyle: 'solid',
    outlineColor: ring ?? theme.colors.brand,
  }),
  veil: (ink: string) => ({
    ...StyleSheet.absoluteFillObject,
    backgroundColor: ink,
    opacity: 0.12,
  }),
}));

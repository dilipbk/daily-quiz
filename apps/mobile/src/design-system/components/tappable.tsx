import { type PropsWithChildren, type Ref, useState } from 'react';
import {
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
  Pressable,
  type HostInstance,
  type Insets,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import { haptics, type HapticName } from '../../lib/haptics';
import { press } from '../motion';

export type TappablePreview = 'pressed' | 'focused';

export interface TappableProps {
  label: string;
  onPress: () => void;
  /** The ink drawn on this surface: the pressed veil is 12% of it. */
  ink: string;
  /** The focus ring, where the theme's own would vanish into the ground. */
  ring?: string;
  role?: 'button' | 'link' | 'imagebutton' | 'listitem';
  hint?: string;
  haptic?: HapticName;
  disabled?: boolean;
  busy?: boolean;
  /** Leave out on a control that can't expand, or can't be selected. */
  expanded?: boolean;
  selected?: boolean;
  hitSlop?: Insets;
  /** Each with a label: iOS drops an action that has none. */
  actions?: readonly AccessibilityActionInfo[];
  onAction?: (event: AccessibilityActionEvent) => void;
  /** Only as wide as its content, so the empty space beside it isn't a target. */
  hug?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Gallery only: holds a state still so it can be photographed. */
  preview?: TappablePreview;
  ref?: Ref<HostInstance>;
  /** Android: takes the keyboard's focus as this turns true. */
  takeFocus?: boolean;
  onFocusChange?: (focused: boolean) => void;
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
  expanded,
  selected,
  hitSlop,
  actions,
  onAction,
  hug,
  style,
  preview,
  ref,
  takeFocus,
  onFocusChange,
  children,
}: PropsWithChildren<TappableProps>) {
  const reduceMotion = useReducedMotion();
  const [held, setHeld] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const pressed = held || preview === 'pressed';
  const focused = hasFocus || preview === 'focused';

  return (
    <Pressable
      ref={ref}
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- `focusable` takes no focus; this does (ADR 0127)
      hasTVPreferredFocus={takeFocus}
      // Android has listitem only as a `role`; as an accessibilityRole it crashes the view.
      {...(role === 'listitem' ? { role } : { accessibilityRole: role })}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, busy: !!busy, expanded, selected }}
      accessibilityActions={actions}
      onAccessibilityAction={onAction}
      // A busy button keeps its focus and its place in the reading order; it only ignores taps.
      disabled={disabled}
      hitSlop={hitSlop}
      style={hug && styles.hug}
      onPressIn={() => {
        setHeld(true);
      }}
      onPressOut={() => {
        setHeld(false);
      }}
      onFocus={() => {
        setHasFocus(true);
        onFocusChange?.(true);
      }}
      onBlur={() => {
        setHasFocus(false);
        onFocusChange?.(false);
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
          press,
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
  hug: { alignSelf: 'flex-start' },
  surface: {
    overflow: 'hidden',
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

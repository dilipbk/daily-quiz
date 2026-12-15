import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles, type UnistylesThemes } from 'react-native-unistyles';

import { useLargeText } from '../use-large-text';
import { Icon, type IconName } from './icon';
import { Tappable, type TappablePreview } from './tappable';
import { Text } from './text';

type Theme = UnistylesThemes['light'];
export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: 'L' | 'M' | 'S';
  /** Decorative; dropped at the accessibility text sizes so the words get the width. */
  icon?: IconName;
  /** Draws the icon alone; `label` is still what the screen reader says. */
  iconOnly?: boolean;
  /** A tertiary sits on the start edge inside a card or a list. */
  align?: 'center' | 'start';
  loading?: boolean;
  disabled?: boolean;
  /** Why it is disabled: drawn under the button and read as its hint. */
  reason?: string;
  /** On a paper in this category's colour, the paper's own inks turned inside out. */
  paper?: keyof Theme['category'];
  preview?: TappablePreview;
}

function inksFor(theme: Theme, { variant = 'primary', disabled, paper }: ButtonProps) {
  const { colors } = theme;
  if (disabled) return { bg: colors.surfaceSunken, fg: colors.textSecondary };
  if (paper) return { bg: theme.category[paper].onFill, fg: theme.category[paper].fill };
  return {
    primary: { bg: colors.brand, fg: colors.brandContrast },
    secondary: { bg: colors.surfaceSunken, fg: colors.textPrimary },
    tertiary: { bg: undefined, fg: colors.textPrimary },
    destructive: { bg: colors.errorFill, fg: colors.errorOnFill },
  }[variant];
}

function Spinner({ color }: { color: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <View style={styles.spinnerBox}>
      <Animated.View style={[styles.spinner, reduceMotion ? styles.breathe : styles.turn]}>
        <Icon name="spinner" color={color} size="100%" />
      </Animated.View>
    </View>
  );
}

export function Button(props: ButtonProps) {
  const { label, onPress, variant = 'primary', size = 'L', icon, iconOnly, loading } = props;
  const { theme } = useUnistyles();
  const large = useLargeText();
  const { bg, fg } = inksFor(theme, props);
  const tertiary = variant === 'tertiary';

  const button = (
    <Tappable
      label={label}
      hint={props.reason}
      onPress={onPress}
      ink={fg}
      ring={props.paper && bg}
      haptic={variant === 'primary' ? 'tap' : 'selection'}
      disabled={props.disabled}
      busy={loading}
      // S is 36 high; the slop brings its target to 48.
      hitSlop={size === 'S' ? { top: 6, bottom: 6 } : undefined}
      preview={props.preview}
      style={[
        styles.button,
        tertiary ? styles.tertiary(props.align) : styles.capsule(size, large),
        iconOnly && styles.iconOnly,
        { backgroundColor: bg },
        !tertiary && props.disabled && styles.disabledEdge,
        variant === 'secondary' && !props.disabled && styles.secondaryEdge,
      ]}
    >
      <View style={[styles.content, loading && styles.hidden]}>
        {icon && (iconOnly ?? !large) && <Icon name={icon} color={fg} />}
        {!iconOnly && (
          <Text
            variant="headline"
            weight={tertiary ? 700 : undefined}
            color={fg}
            style={[styles.label(props.align), tertiary && styles.underlined]}
          >
            {label}
          </Text>
        )}
      </View>
      {loading && <Spinner color={fg} />}
    </Tappable>
  );

  if (!props.reason) return button;
  return (
    <View style={styles.withReason}>
      {button}
      <Text
        variant="footnote"
        color={theme.colors.textSecondary}
        style={styles.reason}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {props.reason}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  button: { justifyContent: 'center', minWidth: theme.size.targetBranded },
  capsule: (size: 'L' | 'M' | 'S', large: boolean) => ({
    minHeight: theme.size[`button${size}`],
    paddingHorizontal: theme.space.xl,
    paddingVertical: theme.space.sm,
    // A wrapped label in a full pill would be an oval.
    borderRadius: large ? theme.radius.xl : theme.radius.pill,
  }),
  tertiary: (align: 'center' | 'start' = 'center') => ({
    minHeight: theme.size.targetBranded,
    padding: theme.space.sm,
    alignSelf: align === 'start' ? 'flex-start' : 'stretch',
    marginStart: align === 'start' ? -theme.space.sm : 0,
  }),
  iconOnly: {
    width: theme.size.targetBranded,
    height: theme.size.targetBranded,
    paddingHorizontal: 0,
    paddingVertical: 0,
    alignSelf: 'flex-start',
  },
  secondaryEdge: { borderWidth: 2, borderColor: theme.colors.borderStrong },
  disabledEdge: { borderWidth: 2, borderStyle: 'dashed', borderColor: theme.colors.borderStrong },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.sm,
  },
  hidden: { opacity: 0 },
  label: (align: 'center' | 'start' = 'center') => ({
    flexShrink: 1,
    textAlign: align === 'start' ? 'auto' : 'center',
  }),
  underlined: { textDecorationLine: 'underline' },
  spinnerBox: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  // As tall as one line of the label, which is what the box's padding leaves at any text size.
  spinner: { height: '100%', maxHeight: theme.size.targetBranded, aspectRatio: 1 },
  turn: {
    animationName: { to: { transform: [{ rotate: '360deg' }] } },
    animationDuration: theme.motion.spin.ms,
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  breathe: {
    animationName: { '50%': { opacity: 0.6 } },
    animationDuration: theme.motion.spin.ms,
    animationIterationCount: 'infinite',
  },
  withReason: { gap: theme.space.xs },
  reason: { textAlign: 'center' },
}));

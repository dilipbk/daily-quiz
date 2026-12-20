import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles, type UnistylesThemes } from 'react-native-unistyles';

import { breathe, turn } from '../motion';
import { useChromeSize, useLargeText } from '../use-large-text';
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
  /** How large an icon drawn alone is, before it grows with the text. */
  iconSize?: number;
  /** A tertiary sits on the start edge inside a card or a list. */
  align?: 'center' | 'start';
  loading?: boolean;
  disabled?: boolean;
  /** Why it is disabled: drawn under the button and read as its hint, only while it is. */
  reason?: string;
  /** On a paper in this category's colour, the paper's own inks turned inside out. */
  paper?: keyof Theme['category'];
  /** For a button that shows or hides more, such as Read more. */
  expanded?: boolean;
  preview?: TappablePreview;
}

function inksFor(theme: Theme, { variant = 'primary', disabled, paper }: ButtonProps) {
  const { colors } = theme;
  if (disabled)
    return {
      bg: variant === 'tertiary' ? undefined : colors.surfaceSunken,
      fg: colors.textSecondary,
    };
  if (paper) {
    const { fill, onFill } = theme.category[paper];
    return variant === 'tertiary' ? { bg: undefined, fg: onFill } : { bg: onFill, fg: fill };
  }
  return {
    primary: { bg: colors.brand, fg: colors.brandContrast },
    secondary: { bg: colors.surfaceSunken, fg: colors.textPrimary },
    tertiary: { bg: undefined, fg: colors.textPrimary },
    destructive: { bg: colors.errorFill, fg: colors.errorOnFill },
  }[variant];
}

/** A turning mark as tall as a headline line, over its parent; with Reduce Motion it breathes. */
export function Spinner({ color }: { color: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <View style={styles.spinnerBox}>
      <Animated.View style={reduceMotion ? breathe : turn}>
        {/* An empty line makes the mark as tall as the label's line at any text size. */}
        <Text variant="headline"> </Text>
        <View style={StyleSheet.absoluteFill}>
          <Icon name="spinner" color={color} size="100%" />
        </View>
      </Animated.View>
    </View>
  );
}

export function Button(props: ButtonProps) {
  const { label, onPress, variant = 'primary', size = 'L', icon, iconOnly, loading } = props;
  const { theme } = useUnistyles();
  const large = useLargeText();
  const loneIconSize = useChromeSize(props.iconSize ?? 20);
  const { bg, fg } = inksFor(theme, props);
  const tertiary = variant === 'tertiary';

  const button = (
    <Tappable
      label={label}
      hint={props.disabled ? props.reason : undefined}
      onPress={onPress}
      ink={fg}
      ring={props.paper && bg}
      haptic={variant === 'primary' && !iconOnly ? 'tap' : 'selection'}
      hug={iconOnly === true || (tertiary && props.align === 'start')}
      disabled={props.disabled}
      busy={loading}
      expanded={props.expanded}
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
        {icon && (iconOnly === true || !large) && (
          <Icon name={icon} color={fg} size={iconOnly ? loneIconSize : 20} />
        )}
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
      {props.disabled && (
        <Text
          variant="footnote"
          color={theme.colors.textSecondary}
          style={styles.reason}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {props.reason}
        </Text>
      )}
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
    // Half its height, so a pill on one line; a real pill cuts the letters of a wrapped label.
    borderRadius: theme.radius.xl,
    marginStart: align === 'start' ? -theme.space.sm : 0,
  }),
  iconOnly: {
    width: theme.size.targetBranded,
    minHeight: theme.size.targetBranded,
    paddingHorizontal: 0,
    paddingVertical: 0,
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
  spinnerBox: { ...StyleSheet.absoluteFillObject, justifyContent: 'center' },
  withReason: { gap: theme.space.xs },
  reason: { textAlign: 'center' },
}));

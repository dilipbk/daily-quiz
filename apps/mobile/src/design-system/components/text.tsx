import { iosRamp, weightNames } from '@repo/design-tokens';
import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';
import { StyleSheet, type UnistylesThemes } from 'react-native-unistyles';

export type TextVariant = keyof UnistylesThemes['light']['type'];

export interface TextProps extends NativeTextProps {
  variant?: TextVariant;
  /** A weight the scale lacks for this variant, such as caption at 700. */
  weight?: 500 | 600 | 700;
  /** Dense chrome (a number in a ring, a badge) stops growing at 1.6×; content never does. */
  chrome?: boolean;
  color?: string;
}

/** The app's one text: a type token that scales by its own Dynamic Type style on iOS. */
export function Text({ variant = 'body', weight, chrome, color, style, ...props }: TextProps) {
  const ramp = iosRamp[variant] as NativeTextProps['dynamicTypeRamp'];
  return (
    <NativeText
      dynamicTypeRamp={ramp}
      allowFontScaling={variant !== 'countdown'}
      maxFontSizeMultiplier={chrome ? 1.6 : undefined}
      android_hyphenationFrequency="normal"
      {...props}
      style={[styles.text(variant, weight), color !== undefined && { color }, style]}
    />
  );
}

const styles = StyleSheet.create((theme) => ({
  text: (variant: TextVariant, weight?: number) => {
    const token = theme.type[variant];
    return {
      ...token,
      // One font file per weight, so a weight is a family name.
      fontFamily: weight
        ? token.fontFamily.replace(/-\w+$/, `-${weightNames[weight] ?? ''}`)
        : token.fontFamily,
      color: theme.colors.textPrimary,
    };
  },
}));

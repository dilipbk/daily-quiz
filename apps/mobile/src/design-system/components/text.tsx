import { iosRamp, weightNames } from '@repo/design-tokens';
import { createContext, type Ref, useContext } from 'react';
import {
  type HostInstance,
  Text as NativeText,
  type TextProps as NativeTextProps,
} from 'react-native';
import { StyleSheet, type UnistylesThemes } from 'react-native-unistyles';

export type TextVariant = keyof UnistylesThemes['light']['type'];

export interface TextProps extends NativeTextProps {
  ref?: Ref<HostInstance>;
  variant?: TextVariant;
  /** A weight the scale lacks for this variant, such as caption at 700. */
  weight?: 500 | 600 | 700 | 800;
  /** Dense chrome (a number in a ring, a badge) stops growing at 1.6×; content never does. */
  chrome?: boolean;
  color?: string;
}

const SurroundingType = createContext<Pick<TextProps, 'variant' | 'weight'> | undefined>(undefined);

/**
 * The app's one text: a type token that scales by its own Dynamic Type style on iOS. Inside
 * another text it keeps that one's type and colour unless it sets its own.
 */
export function Text({
  variant: ownVariant,
  weight: ownWeight,
  chrome,
  color,
  style,
  ...props
}: TextProps) {
  const around = useContext(SurroundingType);
  const variant = ownVariant ?? around?.variant ?? 'body';
  const weight = ownWeight ?? (ownVariant ? undefined : around?.weight);
  const ramp = iosRamp[variant] as NativeTextProps['dynamicTypeRamp'];
  return (
    <SurroundingType value={{ variant, weight }}>
      <NativeText
        dynamicTypeRamp={ramp}
        allowFontScaling={variant !== 'countdown'}
        maxFontSizeMultiplier={chrome ? 1.6 : undefined}
        android_hyphenationFrequency="normal"
        {...props}
        style={[
          styles.text(variant, weight),
          !around && styles.ink,
          color !== undefined && { color },
          style,
        ]}
      />
    </SurroundingType>
  );
}

const styles = StyleSheet.create((theme) => ({
  text: (variant: TextVariant, weight?: number) => {
    const token = theme.type[variant];
    if (!weight) return token;
    // shortcut: no Inter-SemiBold is bundled, so Inter's 600 is its Bold, until the file is added.
    const file = token.fontFamily.startsWith('Inter') && weight === 600 ? 700 : weight;
    // One font file per weight, so a weight is a family name.
    const fontFamily = token.fontFamily.replace(/-\w+$/, `-${weightNames[file] ?? ''}`);
    return { ...token, fontFamily };
  },
  ink: { color: theme.colors.textPrimary },
}));

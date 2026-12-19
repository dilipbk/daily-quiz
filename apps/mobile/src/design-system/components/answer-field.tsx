import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { announce } from '../../lib/a11y/announce';
import { Text } from './text';

export interface AnswerFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  /** The keyboard's Done key: it checks the answer as the button does. */
  onSubmit: () => void;
  format: 'text' | 'number';
  /** In UTF-16 units, as `maxLength` counts them (ADR 0021). */
  maxLength: number;
  /** Read only, while the answer is checked. */
  disabled?: boolean;
  autoFocus?: boolean;
}

/** The count shows for the last 20 characters (DS-04 decision 35). */
const COUNTED = 20;

/**
 * The typed answer: the platform's own field (ADR 0110), named by its visible label, with no
 * keyboard help that could answer for the player (DS-04 decision 36).
 */
export function AnswerField({
  value,
  onChangeText,
  onSubmit,
  format,
  maxLength,
  disabled,
  autoFocus,
}: AnswerFieldProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [focused, setFocused] = useState(false);
  const label = t('session.type.fieldLabel');
  const left = maxLength - value.length;
  const countOf = (count: number) => t('session.type.charsLeft', { count, max: maxLength });
  return (
    <View style={styles.root}>
      <Text variant="callout" weight={600} importantForAccessibility="no" accessible={false}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={(text) => {
          if (disabled) return;
          const after = maxLength - text.length;
          // Said as the count appears and at the cap, never on every key.
          if ((after <= COUNTED && left > COUNTED) || (after === 0 && left > 0)) {
            announce(countOf(after));
          }
          onChangeText(text);
        }}
        onSubmitEditing={onSubmit}
        // The keyboard stays up through the check and the reveal (DS-04 decision 32).
        submitBehavior="submit"
        returnKeyType="done"
        maxLength={maxLength}
        keyboardType={format === 'number' ? 'numbers-and-punctuation' : 'default'}
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        importantForAutofill="no"
        // Not `editable={false}` or a disabled state: on Android either closes the keyboard,
        // which stays up through the check and the reveal (DS-04 decision 32).
        caretHidden={disabled}
        autoFocus={autoFocus}
        onFocus={() => {
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
        }}
        cursorColor={theme.colors.textPrimary}
        selectionColor={theme.colors.brand}
        style={[styles.field, focused && styles.focused, disabled && styles.disabled]}
      />
      {left <= COUNTED && <Count words={countOf(left)} />}
    </View>
  );
}

// Its own component, so it takes the current theme when it appears.
function Count({ words }: { words: string }) {
  const { theme } = useUnistyles();
  return (
    <Animated.View entering={FadeIn.duration(theme.motion.fast.ms)}>
      <Text variant="footnote" color={theme.colors.textSecondary}>
        {words}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { gap: theme.space.xs },
  field: {
    ...theme.type.headline,
    minHeight: 56,
    paddingHorizontal: theme.space.lg,
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surfaceRaised,
    color: theme.colors.textPrimary,
  },
  focused: { borderWidth: 2, borderColor: theme.colors.textPrimary },
  disabled: { backgroundColor: theme.colors.surfaceSunken, color: theme.colors.textSecondary },
}));

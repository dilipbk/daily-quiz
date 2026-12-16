import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  StretchInY,
  StretchOutY,
  useReducedMotion,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLargeText } from '../use-large-text';
import { Icon } from './icon';
import { Text } from './text';

export interface OfflineBannerProps {
  visible: boolean;
  /** What still works: "Your answers are saved on this device." */
  detail: string;
  /** Gallery only: holds the focus ring still so it can be photographed. */
  preview?: 'focused';
}

/**
 * A strip under the header that pushes the content down. Not a control, and not dismissable.
 * The root layout announces it, since more than one screen can show it.
 */
export function OfflineBanner({ visible, detail, preview }: OfflineBannerProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  const large = useLargeText();
  const [hasFocus, setHasFocus] = useState(false);
  const label = t('offlineBanner.label', { detail });

  // Read while hidden too: Unistyles follows only the values a render has read, and a theme can
  // change before the strip shows.
  const ink = theme.colors.textPrimary;

  if (!visible) return null;
  const fast = theme.motion.fast.ms;
  const base = theme.motion.base.ms;
  return (
    <Animated.View
      accessible
      // A stop for the screen reader and the keyboard, though not a control (DS-03 13.5).
      focusable
      accessibilityLabel={label}
      onFocus={() => {
        setHasFocus(true);
      }}
      onBlur={() => {
        setHasFocus(false);
      }}
      entering={(reduceMotion ? FadeIn.duration(fast) : StretchInY.duration(base)).reduceMotion(
        ReduceMotion.Never,
      )}
      exiting={(reduceMotion ? FadeOut.duration(fast) : StretchOutY.duration(base)).reduceMotion(
        ReduceMotion.Never,
      )}
      style={[styles.strip, (hasFocus || preview === 'focused') && styles.focused]}
    >
      <Icon name="offline" color={ink} />
      <Text variant="callout" style={styles.words}>
        <Text weight={600}>{t('offlineBanner.title')}</Text>
        {/* At the accessibility sizes the screen sets the sentence after its card (DS-03 13.5). */}
        {!large && ` ${detail}`}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme) => ({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    padding: theme.space.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceSunken,
    transformOrigin: 'top',
  },
  focused: {
    outlineWidth: 3,
    outlineOffset: 3,
    outlineStyle: 'solid',
    outlineColor: theme.colors.brand,
  },
  words: { flex: 1 },
}));

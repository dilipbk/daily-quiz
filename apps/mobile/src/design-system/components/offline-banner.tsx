import { useEffect } from 'react';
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

import { announce } from '../../lib/a11y/announce';
import { useLargeText } from '../use-large-text';
import { Icon } from './icon';
import { Text } from './text';

export interface OfflineBannerProps {
  visible: boolean;
  /** What still works: "Your answers are saved on this device." */
  detail: string;
}

/** A strip under the header that pushes the content down. Not a control, and not dismissable. */
export function OfflineBanner({ visible, detail }: OfflineBannerProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  const large = useLargeText();
  const label = t('offlineBanner.label', { detail });
  useEffect(() => {
    if (visible) announce(label);
  }, [visible, label]);

  if (!visible) return null;
  const ink = theme.colors.textPrimary;
  const fast = theme.motion.fast.ms;
  const base = theme.motion.base.ms;
  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      entering={(reduceMotion ? FadeIn.duration(fast) : StretchInY.duration(base)).reduceMotion(
        ReduceMotion.Never,
      )}
      exiting={(reduceMotion ? FadeOut.duration(fast) : StretchOutY.duration(base)).reduceMotion(
        ReduceMotion.Never,
      )}
      style={styles.strip}
    >
      <Icon name="offline" color={ink} />
      <Text variant="callout" style={styles.words}>
        <Text variant="callout" weight={600}>
          {t('offlineBanner.title')}
        </Text>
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
  words: { flex: 1 },
}));

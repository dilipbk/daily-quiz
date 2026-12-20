import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { scheduleOnRN } from 'react-native-worklets';

import { Button, Mascot, Text } from '../../design-system/components';
import { useLargeText } from '../../design-system/use-large-text';
import { useLanding } from '../../lib/a11y/use-landing';
import { type Category } from '../../lib/domains';

interface PauseCoverProps {
  category: Category;
  line: string;
  /** Fading out, to call `onLifted` when it has gone. */
  lifting: boolean;
  onResume: () => void;
  onLifted: () => void;
  /** Whether the screen reader lands on it: not behind Leave quiz's alert. */
  land: boolean;
}

/**
 * One cover for every pause: the background, a restored session, the explanation and Leave quiz
 * (DS-04 board 14, decision 12). It hides the question, so time away is never time to think. It is
 * in place from its first frame, and the clock starts only once its fade has ended (decision 13).
 */
export function PauseCover({ category, line, lifting, onResume, onLifted, land }: PauseCoverProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const reduced = useReducedMotion();
  const large = useLargeText();
  // Decided as it shows: Keep playing lands on the question it uncovers instead.
  const [lands] = useState(land);
  const headingRef = useLanding(lands ? 'paused' : undefined);
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!lifting) {
      opacity.set(1);
      return;
    }
    const duration = reduced ? 150 : theme.motion.base.ms;
    opacity.set(
      withTiming(0, { duration, easing: Easing.bezier(0.23, 1, 0.32, 1) }, (finished) => {
        if (finished) scheduleOnRN(onLifted);
      }),
    );
  }, [lifting, onLifted, opacity, reduced, theme.motion.base.ms]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View
      // Not reachable while it leaves: the screen reader goes to what it uncovers.
      accessibilityElementsHidden={lifting}
      importantForAccessibility={lifting ? 'no-hide-descendants' : 'auto'}
      pointerEvents={lifting ? 'none' : 'auto'}
      style={[styles.cover(category), fade]}
    >
      {/* Scrolls at the largest text, so the pinned Resume quiz stays in reach. */}
      <ScrollView contentContainerStyle={styles.middle}>
        <Mascot
          size={large ? 64 : 112}
          body={theme.colors.textPrimary}
          eyes={theme.category[category].tint}
        />
        <Text ref={headingRef} variant="title1" accessibilityRole="header" style={styles.words}>
          {t('pause.title')}
        </Text>
        <Text variant="body" style={styles.words}>
          {line}
        </Text>
      </ScrollView>
      <View style={styles.pinned}>
        <Button icon="play" label={t('pause.resume')} onPress={onResume} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  cover: (category: Category) => ({
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.category[category].tint,
  }),
  middle: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.md,
    paddingHorizontal: theme.space.gutterPhone,
  },
  words: { textAlign: 'center' },
  pinned: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.gutterPhone,
    paddingBottom: rt.insets.bottom + theme.space.lg,
  },
}));

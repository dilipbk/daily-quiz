import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { domainOf } from '../../lib/domains';
import { useChromeSize } from '../use-large-text';
import { Icon } from './icon';

export interface ProgressSegmentsProps {
  total: number;
  /** One per answered question, in order. */
  marks: readonly ('correct' | 'incorrect')[];
  /** The slug of the question's domain: the current segment takes its paper. */
  domain: string;
}

/**
 * One pill per question (DS-03 9.3): four shapes that read in greyscale. A fresh mark fades in and
 * scales up from 0.6 (snappy); with Reduce Motion it only fades.
 */
export function ProgressSegments({ total, marks, domain }: ProgressSegmentsProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { colors, motion } = theme;
  const reduced = useReducedMotion();
  const markSize = useChromeSize(10);

  const done = marks.length;
  const correct = marks.filter((mark) => mark === 'correct').length;
  const fade = FadeIn.duration(motion.fast.ms).reduceMotion(ReduceMotion.Never);
  const pop = reduced
    ? fade
    : ZoomIn.springify()
        .damping(motion.snappy.damping)
        .stiffness(motion.snappy.stiffness)
        .withInitialValues({ scale: 0.6 });

  const label =
    done >= total
      ? t('a11y.session.progressDone', { n: total, correct, incorrect: done - correct })
      : t('a11y.session.progress', { at: done + 1, n: total, correct, incorrect: done - correct });

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.row}>
      {Array.from({ length: total }, (_, at) => {
        const state = at < done ? (marks[at] ?? 'incorrect') : at === done ? 'current' : 'upcoming';
        return (
          <View key={at} testID={`segment-${state}`} style={styles.segment(state)}>
            {state === 'correct' && (
              <>
                <Animated.View entering={fade} style={[styles.fill, styles.correct]} />
                <Animated.View entering={pop}>
                  <Icon
                    name="check"
                    color={colors.brandContrast}
                    size={markSize}
                    strokeWidth={3.2}
                  />
                </Animated.View>
              </>
            )}
            {state === 'incorrect' && (
              <Animated.View entering={pop}>
                <Icon name="x" color={colors.brand} size={markSize} strokeWidth={3.2} />
              </Animated.View>
            )}
            {state === 'current' && (
              <Animated.View
                entering={fade}
                style={[
                  styles.fill,
                  { backgroundColor: theme.category[domainOf(domain).category].fill },
                ]}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', gap: theme.space.xs },
  segment: (state: 'correct' | 'incorrect' | 'current' | 'upcoming') => ({
    flex: 1,
    height: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    borderWidth: 2,
    borderColor: {
      correct: theme.colors.brand,
      incorrect: theme.colors.brand,
      current: theme.colors.textPrimary,
      upcoming: theme.colors.borderStrong,
    }[state],
  }),
  fill: { ...StyleSheet.absoluteFillObject },
  correct: { backgroundColor: theme.colors.brand },
}));

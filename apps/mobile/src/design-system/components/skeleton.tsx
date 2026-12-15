import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import { announce } from '../../lib/a11y/announce';
import { Button } from './button';
import { Text } from './text';

export type SlowStage = 'none' | 'loading' | 'slow' | 'timedOut';

const stages = [
  [3000, 'loading'],
  [6000, 'slow'],
  [10_000, 'timedOut'],
] as const;

/** How long a load has run: a line at 3 s, advice at 6 s, and at 10 s the screen shows ErrorState. */
export function useSlowLoad(loading: boolean): SlowStage {
  const [stage, setStage] = useState<SlowStage>('none');
  useEffect(() => {
    if (!loading) return;
    const timers = stages.map(([ms, next]) =>
      setTimeout(() => {
        setStage(next);
      }, ms),
    );
    return () => {
      timers.forEach(clearTimeout);
      setStage('none');
    };
  }, [loading]);
  return stage;
}

export interface SkeletonProps {
  shape: 'card' | 'rows' | 'text';
  slow?: Exclude<SlowStage, 'timedOut'>;
  onRetry?: () => void;
}

/** Blocks in the shape of what is coming, so the page doesn't jump when it lands (EXP-05). */
export function Skeleton({ shape, slow = 'none', onRetry }: SkeletonProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const isSlow = slow === 'slow';
  useEffect(() => {
    if (isSlow) announce(t('skeleton.slowLine'));
  }, [isSlow, t]);

  const line = (width: `${number}%`) => <View style={styles.line(width, fontScale)} />;
  return (
    <View style={styles.root}>
      <Animated.View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t(isSlow ? 'skeleton.slowLabel' : 'skeleton.label')}
        accessibilityState={{ busy: true }}
        style={[styles.blocks, !reduceMotion && styles.pulse]}
      >
        {shape === 'card' && (
          <>
            <View style={styles.picture} />
            {line('70%')}
            {line('40%')}
          </>
        )}
        {shape === 'rows' &&
          ['60%', '75%', '50%'].map((width) => (
            <View key={width} style={styles.row}>
              <View style={styles.avatar} />
              <View style={styles.rowLines}>
                {line(width as `${number}%`)}
                {line('35%')}
              </View>
            </View>
          ))}
        {shape === 'text' && (
          <>
            {line('100%')}
            {line('92%')}
            {line('64%')}
          </>
        )}
      </Animated.View>
      {slow === 'loading' && (
        // The progress bar above already says it.
        <Text variant="callout" accessibilityElementsHidden importantForAccessibility="no">
          {t('skeleton.line')}
        </Text>
      )}
      {isSlow && <Text variant="callout">{t('skeleton.slowLine')}</Text>}
      {isSlow && onRetry && (
        <Button variant="tertiary" align="start" label={t('errors.retry')} onPress={onRetry} />
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => {
  const block = {
    backgroundColor: theme.colors.surfaceSunken,
    // In high contrast the fill alone is too faint to see.
    ...(theme.highContrast && { borderWidth: 2, borderColor: theme.colors.borderStrong }),
  };
  return {
    root: { gap: theme.space.sm },
    blocks: { gap: theme.space.md },
    pulse: {
      animationName: { from: { opacity: 0.6 }, to: { opacity: 1 } },
      animationDuration: theme.motion.slow.ms,
      animationDirection: 'alternate',
      animationIterationCount: 'infinite',
    },
    picture: { ...block, height: theme.size.avatarXl, borderRadius: theme.radius.md },
    avatar: {
      ...block,
      width: theme.size.avatarMd,
      height: theme.size.avatarMd,
      borderRadius: theme.radius.pill,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
    rowLines: { flex: 1, gap: theme.space.sm },
    // As tall as the text it stands for, so it grows with the text size.
    line: (width: `${number}%`, fontScale: number) => ({
      ...block,
      width,
      height: theme.type.body.lineHeight * fontScale,
      borderRadius: theme.radius.sm,
    }),
  };
});

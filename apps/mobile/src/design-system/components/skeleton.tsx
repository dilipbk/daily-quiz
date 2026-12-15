import { type PropsWithChildren, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';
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

/** Only the fill pulses; the block's high-contrast edge stays solid (DS-03 13.7). */
function Block({ style, children }: PropsWithChildren<{ style: ViewStyle }>) {
  const reduceMotion = useReducedMotion();
  return (
    <View style={[styles.block, style]}>
      <Animated.View style={[styles.fill, !reduceMotion && styles.pulse]} />
      {children}
    </View>
  );
}

// An empty line of text makes the block as tall as the text it stands for, at any text size.
const line = (width: `${number}%`) => (
  <Block style={styles.line(width)}>
    <Text> </Text>
  </Block>
);

/** Blocks in the shape of what is coming, so the page doesn't jump when it lands (EXP-05). */
export function Skeleton({ shape, slow = 'none', onRetry }: SkeletonProps) {
  const { t } = useTranslation();
  const isSlow = slow === 'slow';
  useEffect(() => {
    if (isSlow) announce(t('skeleton.slowLine'));
  }, [isSlow, t]);

  return (
    <View style={styles.root}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t(isSlow ? 'skeleton.slowLabel' : 'skeleton.label')}
        accessibilityState={{ busy: true }}
        style={styles.blocks}
      >
        {shape === 'card' && (
          <>
            <Block style={styles.picture} />
            {line('70%')}
            {line('40%')}
          </>
        )}
        {shape === 'rows' &&
          ['60%', '75%', '50%'].map((width) => (
            <View key={width} style={styles.row}>
              <Block style={styles.avatar} />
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
      </View>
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

const styles = StyleSheet.create((theme) => ({
  root: { gap: theme.space.sm },
  blocks: { gap: theme.space.md },
  block: {
    overflow: 'hidden',
    // In high contrast the fill alone is too faint to see.
    ...(theme.highContrast && { borderWidth: 2, borderColor: theme.colors.borderStrong }),
  },
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: theme.colors.surfaceSunken },
  pulse: {
    animationName: { from: { opacity: 0.6 }, to: { opacity: 1 } },
    animationDuration: theme.motion.slow.ms,
    animationDirection: 'alternate',
    animationIterationCount: 'infinite',
  },
  picture: { height: theme.size.avatarXl, borderRadius: theme.radius.md },
  avatar: {
    width: theme.size.avatarMd,
    height: theme.size.avatarMd,
    borderRadius: theme.radius.pill,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  rowLines: { flex: 1, gap: theme.space.sm },
  line: (width: `${number}%`) => ({ width, borderRadius: theme.radius.sm }),
}));

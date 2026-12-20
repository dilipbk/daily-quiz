import { Fragment, type PropsWithChildren, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import { announce } from '../../lib/a11y/announce';
import { pulse } from '../motion';
import { Button } from './button';
import { Text } from './text';

export type SlowStage = 'none' | 'loading' | 'slow' | 'timedOut';

const stages = [
  [3000, 'loading'],
  [6000, 'slow'],
  [10_000, 'timedOut'],
] as const;

/**
 * How long a load has run: a line at 3 s, advice at 6 s, and at 10 s the screen shows ErrorState.
 * Count `attempt` up on each "Try again": a refetch keeps `loading` true, and the clock restarts.
 */
export function useSlowLoad(loading: boolean, attempt: number): SlowStage {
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
  }, [loading, attempt]);
  return stage;
}

export interface SkeletonProps {
  shape: 'card' | 'quiz' | 'rows' | 'text' | 'today';
  slow?: Exclude<SlowStage, 'timedOut'>;
  onRetry?: () => void;
}

/** Only the fill pulses; the block's high-contrast edge stays solid (DS-03 13.7). */
function Block({ style, children }: PropsWithChildren<{ style: ViewStyle }>) {
  const reduceMotion = useReducedMotion();
  return (
    <View style={[styles.block, style]}>
      <Animated.View style={[styles.fill, !reduceMotion && pulse]} />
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
  const loadingLine = slow === 'loading' && <Text variant="callout">{t('skeleton.line')}</Text>;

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
            {loadingLine}
            {line('70%')}
            {line('40%')}
          </>
        )}
        {shape === 'today' && (
          <>
            <Block style={styles.daily} />
            {loadingLine}
            {line('45%')}
            <Block style={styles.module} />
            <Block style={styles.module} />
          </>
        )}
        {shape === 'quiz' && (
          <>
            <Block style={styles.picture} />
            {loadingLine}
            {['a', 'b', 'c', 'd'].map((answer) => (
              <Block key={answer} style={styles.answer} />
            ))}
          </>
        )}
        {shape === 'rows' &&
          (['60%', '75%', '50%'] as const).map((width, index) => (
            <Fragment key={width}>
              <View style={styles.row}>
                <Block style={styles.avatar} />
                <View style={styles.rowLines}>
                  {line(width)}
                  {line('35%')}
                </View>
              </View>
              {index === 0 && loadingLine}
            </Fragment>
          ))}
        {shape === 'text' && (
          <>
            {line('100%')}
            {loadingLine}
            {line('92%')}
            {line('64%')}
          </>
        )}
      </View>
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
  picture: { height: theme.size.avatarXl, borderRadius: theme.radius.md },
  // DS-04 5.1: the daily card, a section title and two module cards.
  daily: { height: 268, ...theme.cutPaper.hero },
  module: { height: 72, ...theme.cutPaper.card },
  answer: { height: theme.size.answerSessionIphone, borderRadius: theme.radius.lg },
  avatar: {
    width: theme.size.avatarMd,
    height: theme.size.avatarMd,
    borderRadius: theme.radius.pill,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  rowLines: { flex: 1, gap: theme.space.sm },
  line: (width: `${number}%`) => ({ width, borderRadius: theme.radius.sm }),
}));

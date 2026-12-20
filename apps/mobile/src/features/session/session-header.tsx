import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, type SharedValue } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Icon, ProgressSegments, Text, TimerBar, TimerRing } from '../../design-system/components';
import { useChromeSize, useLargeText } from '../../design-system/use-large-text';
import { LeaveButton } from './leave-header';

interface SessionHeaderProps {
  onLeave: () => void;
  total: number;
  marks: readonly ('correct' | 'incorrect')[];
  domain: string;
  /** Absent with the Untimed setting: no ring and no bar (DS-03 9.4). */
  clock?: {
    remaining: SharedValue<number>;
    limitMs: number;
    factor?: 1.5 | 2;
    paused?: boolean;
    stoppedMs?: number;
  };
  points: number;
}

/**
 * Leave quiz, progress, timer and points in one row, the timer bar under it (spec §9.2, DS-03
 * 9.4). At the accessibility text sizes the segments take a row of their own.
 */
export function SessionHeader({
  onLeave,
  total,
  marks,
  domain,
  clock,
  points,
}: SessionHeaderProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const largeText = useLargeText();
  const star = useChromeSize(16);
  const segments = <ProgressSegments total={total} marks={marks} domain={domain} />;
  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <LeaveButton onLeave={onLeave} />
        <View style={styles.segments}>{!largeText && segments}</View>
        {clock && <TimerRing {...clock} />}
        <View
          accessible
          accessibilityLabel={t('a11y.session.points', { points })}
          style={styles.points}
        >
          <Icon name="star" color={theme.colors.textPrimary} size={star} filled />
          {/* Cross-fades to each new score (DS-03 9.4). */}
          <Animated.View
            key={points}
            entering={FadeIn.duration(theme.motion.fast.ms).reduceMotion(ReduceMotion.Never)}
          >
            <Text variant="callout" weight={700} style={styles.figures}>
              {t('session.points', { points })}
            </Text>
          </Animated.View>
        </View>
      </View>
      {largeText && <View style={styles.ownRow}>{segments}</View>}
      {clock && (
        <TimerBar remaining={clock.remaining} limitMs={clock.limitMs} paused={clock.paused} />
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  header: { gap: theme.space.sm, paddingTop: theme.space.sm, paddingBottom: theme.space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingHorizontal: theme.space.xs,
    paddingRight: theme.space.gutterPhone,
  },
  segments: { flex: 1 },
  ownRow: { paddingHorizontal: theme.space.gutterPhone },
  figures: { fontVariant: ['tabular-nums'] },
  points: { flexDirection: 'row', alignItems: 'center', gap: theme.space.xs },
}));

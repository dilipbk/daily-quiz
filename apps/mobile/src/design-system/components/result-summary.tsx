import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLanding } from '../../lib/a11y/use-landing';
import { formatDuration } from '../../lib/i18n/duration';
import { useLargeText } from '../use-large-text';
import { Icon } from './icon';
import { Mascot } from './mascot';
import { ResultMarks } from './result-marks';
import { StreakFlame } from './streak-flame';
import { Text } from './text';

/** Under this share right, the mascot stays calm instead of cheering. */
const cheerFrom = 0.5;

function Row({
  icon,
  label,
  value,
  spoken,
  roomFor,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  spoken: string;
  /** Another value this row can have: the row is as high as the taller one needs, so it never moves. */
  roomFor?: string;
}) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const largeText = useLargeText();
  return (
    <View
      accessible
      accessibilityLabel={t('results.row', { label, value: spoken })}
      style={styles.row}
    >
      {!largeText && <View style={styles.rowIcon}>{icon}</View>}
      <View style={styles.rowWords}>
        <Text variant="footnote" color={theme.colors.textSecondary}>
          {label}
        </Text>
        <View style={styles.values}>
          <Text variant="headline" style={[styles.figures, styles.value]}>
            {value}
          </Text>
          {/* The label above is all a screen reader hears. The largest text reserves nothing. */}
          {roomFor && !largeText && (
            <Text variant="headline" style={[styles.figures, styles.value, styles.room]}>
              {roomFor}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

function RankRow({ percentile }: { percentile: number | 'held' }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const held = t('results.rankHeld');
  const rank = (share: number) => t('results.rankValue', { share: share / 100 });
  const value = percentile === 'held' ? held : rank(percentile);
  return (
    <View style={styles.divided}>
      <Row
        icon={<Icon name="trophy" color={theme.colors.textPrimary} size={22} />}
        label={t('results.rank')}
        value={value}
        spoken={value}
        roomFor={percentile === 'held' ? rank(100) : held}
      />
    </View>
  );
}

// Its own component, so a theme change while it is hidden reaches it when it shows.
function StreakRow({ count }: { count: number }) {
  const { t } = useTranslation();
  const days = t('results.streakValue', { count });
  return (
    <View style={styles.divided}>
      <Row icon={<StreakFlame />} label={t('results.streak')} value={days} spoken={days} />
    </View>
  );
}

export interface ResultSummaryProps {
  kind: string;
  /** Whether each answer was right, in order. At least one. */
  marks: readonly boolean[];
  /** Unknown for a quiz finished on another device. */
  elapsedMs?: number;
  /** In days, once known. */
  streak?: number;
  /** The share of players beaten, or its place while the result is on its way (DLY-06, RES-05). */
  percentile?: number | 'held';
  /** Where the result stands with the server, under the rows. */
  status?: ReactNode;
  /** The screen reader lands on the score again each time this changes. */
  landAgain?: number;
}

/** The score, the marks and the rows of a finished quiz (RES-01). The screen reader lands on the score. */
export function ResultSummary({
  kind,
  marks,
  elapsedMs,
  streak,
  percentile,
  status,
  landAgain,
}: ResultSummaryProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const largeText = useLargeText();
  const correct = marks.filter(Boolean).length;
  const total = marks.length;
  const accuracy = correct / total;
  const heading = t('results.heading', { kind, correct, total, accuracy });
  const mascot = (
    <Mascot
      pose={accuracy >= cheerFrom ? 'happy' : 'idle'}
      size={largeText ? 64 : 96}
      body={theme.colors.textPrimary}
      eyes={theme.colors.bg}
    />
  );
  return (
    <View style={styles.root}>
      <View style={styles.hero(largeText)}>
        {largeText && mascot}
        <View style={styles.heroWords}>
          <View
            ref={useLanding(heading, landAgain)}
            accessible
            accessibilityRole="header"
            accessibilityLabel={heading}
          >
            <Text variant="footnote" weight={600} color={theme.colors.textSecondary}>
              {kind}
            </Text>
            <Text variant="display" style={styles.figures}>
              {t('results.score', { correct, total })}
            </Text>
            <Text variant="callout" color={theme.colors.textSecondary}>
              {t('results.accuracy', { accuracy })}
            </Text>
          </View>
          <ResultMarks marks={marks} />
        </View>
        {!largeText && mascot}
      </View>
      <View style={styles.card}>
        {elapsedMs !== undefined && (
          <Row
            icon={<Icon name="clock" color={theme.colors.textPrimary} size={22} />}
            label={t('results.time')}
            value={formatDuration(elapsedMs, 'minutes')}
            spoken={formatDuration(elapsedMs, 'minutes', 'spoken')}
          />
        )}
        {streak !== undefined && <StreakRow count={streak} />}
        {percentile !== undefined && <RankRow percentile={percentile} />}
      </View>
      {status}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { gap: theme.space.lg },
  hero: (largeText: boolean) =>
    largeText
      ? { gap: theme.space.md }
      : {
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.space.lg,
          padding: theme.space.sm,
        },
  heroWords: { flex: 1, gap: theme.space.sm },
  figures: { fontVariant: ['tabular-nums'] },
  card: {
    paddingHorizontal: theme.space.lg,
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.highContrast ? 2 : 0,
    borderColor: theme.colors.border,
  },
  divided: { borderTopWidth: 1, borderColor: theme.colors.border },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.space.md,
    paddingVertical: theme.space.sm,
  },
  rowIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rowWords: { flex: 1 },
  // Side by side, with the second one off the edge, so the row is as high as the taller one.
  values: { flexDirection: 'row', overflow: 'hidden' },
  value: { width: '100%', flexShrink: 0 },
  room: { opacity: 0 },
}));

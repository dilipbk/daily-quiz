import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useChromeSize } from '../use-large-text';
import { Icon } from './icon';

interface ResultMarksProps {
  marks: readonly boolean[];
  size?: number;
  /** The brand's unless given, such as a paper's ink and its ground. */
  ink?: string;
  ground?: string;
  /** For a quiz under way: the next question's ring, and a bar for each after it. */
  total?: number;
}

/** One mark per question: filled with a tick when right, outlined with a cross when not (A11Y-05). */
export function ResultMarks({ marks, size = 28, ink, ground, total = 0 }: ResultMarksProps) {
  const { t } = useTranslation();
  const { colors } = useUnistyles().theme;
  const side = useChromeSize(size);
  const markInk = ink ?? colors.brand;
  // shortcut: English commas, as Hermes has no Intl.ListFormat (ADR 0126); a message when V1 adds a language.
  const list = marks.map((right) => t(right ? 'results.correct' : 'results.incorrect')).join(', ');
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('results.marks', { list })}
      style={styles.row}
    >
      {marks.map((right, at) => (
        <View
          key={at}
          style={[
            styles.mark(side),
            right ? { backgroundColor: markInk } : { borderWidth: 2, borderColor: markInk },
          ]}
        >
          <Icon
            name={right ? 'check' : 'x'}
            color={right ? (ground ?? colors.brandContrast) : markInk}
            size={side * 0.6}
            strokeWidth={3.2}
          />
        </View>
      ))}
      {Array.from({ length: Math.max(0, total - marks.length) }, (_, at) =>
        at === 0 ? (
          <View key="now" style={[styles.mark(side), styles.now(markInk)]}>
            <View style={styles.dot(side, markInk)} />
          </View>
        ) : (
          <View key={at} style={[styles.mark(side), styles.upcoming]}>
            <View style={styles.bar(markInk)} />
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.xs },
  mark: (side: number) => ({
    width: side,
    height: side,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
  }),
  now: (ink: string) => ({ borderWidth: 3, borderColor: ink }),
  dot: (side: number, ink: string) => ({
    width: side / 3,
    height: side / 3,
    borderRadius: side,
    backgroundColor: ink,
  }),
  upcoming: { justifyContent: 'flex-end' },
  bar: (ink: string) => ({
    alignSelf: 'stretch',
    height: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: ink,
  }),
}));

import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useChromeSize } from '../use-large-text';
import { Icon } from './icon';

/** One mark per question: filled with a tick when right, outlined with a cross when not (A11Y-05). */
export function ResultMarks({ marks, size = 28 }: { marks: readonly boolean[]; size?: number }) {
  const { t } = useTranslation();
  const { colors } = useUnistyles().theme;
  const side = useChromeSize(size);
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
        <View key={at} style={[styles.mark(side), right ? styles.correct : styles.incorrect]}>
          <Icon
            name={right ? 'check' : 'x'}
            color={right ? colors.brandContrast : colors.brand}
            size={side * 0.6}
            strokeWidth={3.2}
          />
        </View>
      ))}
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
  correct: { backgroundColor: theme.colors.brand },
  incorrect: { borderWidth: 2, borderColor: theme.colors.brand },
}));

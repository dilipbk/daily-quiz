import type { Block } from '@repo/content-blocks';
import type { Renderings } from '@repo/contracts';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLanding } from '../../lib/a11y/use-landing';
import { domainOf, type Category } from '../../lib/domains';
import { useArrival } from '../motion';
import { useChromeSize } from '../use-large-text';
import { Blocks, wordsOf } from './blocks';
import { Icon } from './icon';
import { Text } from './text';

export interface QuestionViewProps {
  /** Counted from 1. */
  at: number;
  total: number;
  /** The domain's slug: the paper's colour, its mark and its name. */
  domain: string;
  prompt: readonly Block[];
  renderings: Renderings;
  /** A change lands the screen reader on the heading again, as after a pause. */
  landing?: number;
}

/**
 * The question on its domain's paper. The screen reader lands on its heading as it appears, so
 * give each question its own `key` (A11Y-02).
 */
export function QuestionView({
  at,
  total,
  domain,
  prompt,
  renderings,
  landing,
}: QuestionViewProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const entering = useArrival();
  const { category, icon, nameKey } = domainOf(domain);
  const ink = theme.category[category].onFill;
  const question = prompt.slice(0, 1);
  const [first] = question;
  // An accessible heading hides what is inside it, so it holds words only: no link, maths or picture.
  const wordsOnly =
    first?.type === 'paragraph' && first.children.every(({ type }) => type === 'text');
  const text = wordsOf(question, renderings);
  const counter = { at, total, domain: t(nameKey) };
  const label = t('session.question', { ...counter, text });
  const questionBlock = (
    <Blocks
      blocks={question}
      renderings={renderings}
      color={ink}
      variant={text.length > 90 ? 'title3' : 'title2'}
      outset={theme.space.xl}
      paper={category}
    />
  );
  const headingRef = useLanding(label, landing);
  const iconSize = useChromeSize(16);
  return (
    <Animated.View entering={entering} style={styles.card(category)}>
      <View
        ref={headingRef}
        accessible
        accessibilityRole="header"
        accessibilityLabel={label}
        style={styles.heading}
      >
        <View style={styles.counter}>
          <Icon name={icon} color={ink} size={iconSize} />
          <Text variant="footnote" weight={600} color={ink} style={styles.counterWords}>
            {t('session.counter', counter)}
          </Text>
        </View>
        {wordsOnly && questionBlock}
      </View>
      {!wordsOnly && questionBlock}
      <Blocks
        blocks={prompt.slice(1)}
        renderings={renderings}
        color={ink}
        outset={theme.space.xl}
        paper={category}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: (category: Category) => ({
    gap: theme.space.md,
    padding: theme.space.xl,
    backgroundColor: theme.category[category].fill,
    ...theme.cutPaper.hero,
    ...(theme.highContrast && { borderWidth: 2, borderColor: theme.colors.textPrimary }),
  }),
  heading: { gap: theme.space.md },
  counter: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
  counterWords: { flexShrink: 1 },
}));

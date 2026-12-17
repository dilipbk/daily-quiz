import type { Block } from '@repo/content-blocks';
import type { Renderings, SessionQuestion } from '@repo/contracts';
import { openBrowserAsync } from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, type StyleProp, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLanding } from '../../lib/a11y/use-landing';
import { reportError } from '../../lib/reporter';
import { useArrival } from '../motion';
import { useChromeSize } from '../use-large-text';
import { Blocks } from './blocks';
import { Icon } from './icon';
import { Tappable } from './tappable';
import { Text } from './text';

export interface ExplanationPanelProps {
  correct: boolean;
  /** The right answer in words. */
  answer: string;
  blocks: readonly Block[];
  renderings: Renderings;
  sources: SessionQuestion['explanation']['sources'];
  onLayout?: (event: LayoutChangeEvent) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * A row of its own, so it is a full target (A11Y-07). The contract lets only https through. One
 * that stands `alone`, under no "Sources" heading, says what it is.
 */
function SourceLink({ name, url, alone }: { name: string; url: string; alone?: boolean }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const iconSize = useChromeSize(16);
  return (
    <Tappable
      role="link"
      label={alone ? t('explanation.source', { name }) : name}
      hint={t('explanation.opensInBrowser')}
      ink={theme.colors.textPrimary}
      onPress={() => {
        openBrowserAsync(url).catch(reportError);
      }}
      style={styles.source}
    >
      <Icon name="link" color={theme.colors.textSecondary} size={iconSize} />
      <Text
        variant="footnote"
        weight={600}
        color={theme.colors.textSecondary}
        style={styles.sourceWords}
      >
        {alone && `${t('explanation.sourceWord')} `}
        <Text color={theme.colors.textPrimary} style={styles.sourceName}>
          {name}
        </Text>
      </Text>
    </Tappable>
  );
}

/**
 * The result, why it is so, and what that rests on (PLAY-06). The screen reader lands on the
 * heading, which is the one time it says the result (DS-03 14.1).
 */
export function ExplanationPanel({
  correct,
  answer,
  blocks,
  renderings,
  sources,
  onLayout,
  style,
}: ExplanationPanelProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const entering = useArrival();
  const iconSize = useChromeSize(20);
  const result = correct ? 'correct' : 'incorrect';
  const ink = correct ? theme.colors.success : theme.colors.error;
  const [only] = sources.length === 1 ? sources : [];
  const label = t(`explanation.${result}`, { answer });
  const headingRef = useLanding(label);
  return (
    <Animated.View entering={entering} onLayout={onLayout} style={[styles.card, style]}>
      <View
        ref={headingRef}
        accessible
        accessibilityRole="header"
        accessibilityLabel={label}
        style={styles.heading}
      >
        <View style={styles.result}>
          <Icon name={correct ? 'check' : 'x'} color={ink} size={iconSize} strokeWidth={3} />
          <Text variant="headline" weight={700} color={ink}>
            {t(`answer.${result}`)}
          </Text>
        </View>
        <Text variant="headline">{correct ? answer : t('explanation.answerIs', { answer })}</Text>
      </View>
      <Blocks blocks={blocks} renderings={renderings} />
      {only ? (
        <SourceLink name={only.title} url={only.url} alone />
      ) : (
        <View style={styles.sources}>
          <Text variant="footnote" weight={700} color={theme.colors.textSecondary}>
            {t('explanation.sources')}
          </Text>
          {sources.map(({ title, url }) => (
            <SourceLink key={url} name={title} url={url} />
          ))}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    gap: theme.space.sm,
    padding: theme.space.lg,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surfaceRaised,
    ...(theme.highContrast && { borderWidth: 2, borderColor: theme.colors.border }),
  },
  heading: { gap: theme.space.sm },
  result: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
  sources: { gap: theme.space.sm, paddingTop: theme.space.sm },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: theme.size.targetBranded,
    borderRadius: theme.radius.sm,
  },
  sourceWords: { flexShrink: 1 },
  sourceName: { textDecorationLine: 'underline' },
}));

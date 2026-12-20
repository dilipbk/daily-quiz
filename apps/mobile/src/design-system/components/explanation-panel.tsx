import type { Block, ImageBlock } from '@repo/content-blocks';
import type { Renderings, SessionQuestion } from '@repo/contracts';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLanding } from '../../lib/a11y/use-landing';
import { reportError } from '../../lib/reporter';
import { useArrival } from '../motion';
import { useChromeSize, useLargeText } from '../use-large-text';
import { Blocks, wordsOf } from './blocks';
import { Button } from './button';
import { Icon } from './icon';
import { imageOf, Picture, usePictureStatus } from './picture';
import { Tappable } from './tappable';
import { Text } from './text';

/** A line under the answer, and the words the heading reads in its place. */
export interface AnswerNote {
  line: string;
  said: string;
}

export interface ExplanationPanelProps {
  /** `timeUp`: no answer came; said in ink, not as an error (DS-04 decision 22). */
  result: 'correct' | 'incorrect' | 'timeUp';
  /** The right answer in words. */
  answer: string;
  /** The right picture, beside the answer: its words alone don't say which it was (DS-04 29). */
  picture?: ImageBlock;
  note?: AnswerNote;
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

/** Two lines and Read more at the default sizes; all of it at the accessibility sizes (DS-03 14.1). */
function Explanation({ blocks, renderings }: Pick<ExplanationPanelProps, 'blocks' | 'renderings'>) {
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  const large = useLargeText();
  const [overflows, setOverflows] = useState(false);
  const [open, setOpen] = useState(false);
  const [first, ...rest] = blocks;
  // Only plain text clamps: the clamp never cuts a block or a link.
  const clampable =
    !large && first?.type === 'paragraph' && first.children.every(({ type }) => type === 'text');
  const more = clampable && (overflows || rest.length > 0);
  if (!clampable || (open && more)) {
    return (
      <>
        {/* The added text fades in; the card's height changes at once (DS-03 14.1). */}
        <Animated.View
          entering={more && !reduceMotion ? FadeIn.duration(theme.motion.fast.ms) : undefined}
          style={styles.blocks}
        >
          <Blocks blocks={blocks} renderings={renderings} />
        </Animated.View>
        {more && (
          <MoreButton
            open
            onPress={() => {
              setOpen(false);
            }}
          />
        )}
      </>
    );
  }
  return (
    <>
      {/* The clamp is visual only: the whole text is read (DS-03 14.1). */}
      <View accessible accessibilityLabel={wordsOf(blocks, renderings)}>
        <Blocks
          blocks={[first]}
          renderings={renderings}
          clamp={
            more
              ? { numberOfLines: 2 }
              : {
                  onTextLayout: ({ nativeEvent }) => {
                    if (nativeEvent.lines.length > 2) setOverflows(true);
                  },
                }
          }
        />
      </View>
      {more && (
        <MoreButton
          open={false}
          onPress={() => {
            setOpen(true);
          }}
        />
      )}
    </>
  );
}

function MoreButton({ open, onPress }: { open: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      label={t(open ? 'explanation.showLess' : 'explanation.readMore')}
      variant="tertiary"
      align="start"
      expanded={open}
      onPress={onPress}
    />
  );
}

/** The right picture, small and unlabelled; left out when it didn't load, as the heading names it. */
function AnswerPicture({ block, renderings }: { block: ImageBlock; renderings: Renderings }) {
  const [status, setStatus] = usePictureStatus(!!imageOf(block.assetId, renderings), 0);
  if (status === 'failed') return null;
  return (
    <View style={styles.picture}>
      <Picture
        block={block}
        renderings={renderings}
        status={status === 'slow' ? 'loading' : status}
        onStatus={setStatus}
        attempt={0}
        aspectRatio={4 / 3}
      />
    </View>
  );
}

/**
 * The result, why it is so, and what that rests on (PLAY-06). The screen reader lands on the
 * heading, which is the one time it says the result (DS-03 14.1).
 */
export function ExplanationPanel({
  result,
  answer,
  picture,
  note,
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
  const large = useLargeText();
  const correct = result === 'correct';
  const ink = {
    correct: theme.colors.success,
    incorrect: theme.colors.error,
    timeUp: theme.colors.textPrimary,
  }[result];
  const [only] = sources.length === 1 ? sources : [];
  const said = note?.said ?? t(`explanation.${result}`, { answer });
  const label = picture ? `${said} ${picture.alt}` : said;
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
          <Icon
            name={({ correct: 'check', incorrect: 'x', timeUp: 'clock' } as const)[result]}
            color={ink}
            size={iconSize}
            strokeWidth={3}
          />
          <Text variant="headline" weight={700} color={ink}>
            {t(`answer.${result}`)}
          </Text>
        </View>
        <View style={[styles.answer, large && styles.stacked]}>
          {picture && <AnswerPicture block={picture} renderings={renderings} />}
          <Text variant="headline" style={styles.answerWords}>
            {correct ? answer : t('explanation.answerIs', { answer })}
          </Text>
        </View>
        {note && (
          <Text variant="callout" weight={600}>
            {note.line}
          </Text>
        )}
      </View>
      <Explanation blocks={blocks} renderings={renderings} />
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
  answer: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  // At the accessibility sizes the words take the full width, under the picture.
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  answerWords: { flexShrink: 1 },
  blocks: { gap: theme.space.sm },
  picture: { width: 96 },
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

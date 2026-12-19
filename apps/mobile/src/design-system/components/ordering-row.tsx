import type { Block } from '@repo/content-blocks';
import type { Renderings } from '@repo/contracts';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles, type UnistylesThemes } from 'react-native-unistyles';

import { useChromeSize, useLargeText } from '../use-large-text';
import { Blocks, wordsOf } from './blocks';
import { Icon } from './icon';
import { Tappable, type TappablePreview, type TappableProps } from './tappable';
import { Text } from './text';

/** `picked` is under a finger; `selected` waits for the tap on its new place (DS-04 4.2). */
export type OrderingRowState =
  'idle' | 'picked' | 'selected' | 'locked' | 'correct' | 'incorrect' | 'revealed' | 'disabled';

export interface OrderingRowProps extends Pick<
  TappableProps,
  'ref' | 'takeFocus' | 'onFocusChange'
> {
  blocks: readonly Block[];
  renderings: Renderings;
  /** From 1. */
  place: number;
  count: number;
  state: OrderingRowState;
  /** Where an incorrect row belongs, from 1. */
  belongs?: number;
  /** What a tap does here, while another row is selected. */
  hint?: string;
  onPress?: () => void;
  /** Move up (-1) or down (1): the accessibility actions, offered only where the row can go (A11Y-09). */
  onMove?: (by: -1 | 1) => void;
  preview?: TappablePreview;
}

type Theme = UnistylesThemes['light'];

const inksFor = ({ colors }: Theme, state: OrderingRowState) =>
  ({
    idle: { bg: colors.surfaceRaised, fg: colors.textPrimary, mark: colors.borderStrong },
    picked: { bg: colors.surfaceRaised, fg: colors.textPrimary, mark: colors.borderStrong },
    selected: { bg: colors.surfaceRaised, fg: colors.textPrimary, mark: colors.borderStrong },
    locked: { bg: colors.brand, fg: colors.brandContrast, mark: colors.brandContrast },
    correct: { bg: colors.successFill, fg: colors.successOnFill, mark: colors.successOnFill },
    incorrect: { bg: colors.errorFill, fg: colors.errorOnFill, mark: colors.errorOnFill },
    revealed: { bg: colors.successTint, fg: colors.textPrimary, mark: colors.success },
    disabled: { bg: colors.surfaceSunken, fg: colors.textSecondary, mark: colors.borderStrong },
  })[state];

const movable = (state: OrderingRowState) =>
  state === 'idle' || state === 'picked' || state === 'selected';

/** One row of an `ordering` question: a position, not a choice (DS-04 4.2). */
export function OrderingRow({
  blocks,
  renderings,
  place,
  count,
  state,
  belongs,
  hint,
  onPress,
  onMove,
  preview,
  ref,
  takeFocus,
  onFocusChange,
}: OrderingRowProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const large = useLargeText();
  const box = useChromeSize(28);
  const markSize = useChromeSize(22);
  const gripSize = useChromeSize(24);
  const { bg, fg, mark } = inksFor(theme, state);
  const can = movable(state);
  const label = t('session.ordering.row', {
    item: wordsOf(blocks, renderings),
    place,
    count,
    state,
    belongs,
  });
  const actions =
    can && onMove
      ? [
          ...(place > 1 ? [{ name: 'moveUp', label: t('session.ordering.moveUp') }] : []),
          ...(place < count ? [{ name: 'moveDown', label: t('session.ordering.moveDown') }] : []),
        ]
      : [];
  const result = state === 'correct' || state === 'incorrect' || state === 'revealed';
  const resultMark = result && (
    <Animated.View
      key={state}
      entering={FadeIn.duration(theme.motion.fast.ms).reduceMotion(ReduceMotion.Never)}
    >
      <Icon
        name={state === 'incorrect' ? 'x' : 'check'}
        color={mark}
        size={markSize}
        strokeWidth={3}
      />
    </Animated.View>
  );
  return (
    <Tappable
      role="listitem"
      label={label}
      hint={hint}
      ink={fg}
      disabled={!can}
      selected={state === 'selected' || state === 'picked' || undefined}
      actions={actions}
      onAction={({ nativeEvent }) => {
        onMove?.(nativeEvent.actionName === 'moveUp' ? -1 : 1);
      }}
      onPress={() => onPress?.()}
      preview={preview}
      ref={ref}
      takeFocus={takeFocus}
      onFocusChange={onFocusChange}
      style={[styles.tile(bg), styles.edge(state)]}
    >
      <View style={[styles.start, large && result && styles.under]}>
        <View style={styles.number(box, fg)} importantForAccessibility="no-hide-descendants">
          <Text variant="footnote" weight={700} chrome color={fg}>
            {place}
          </Text>
        </View>
        {large && resultMark}
      </View>
      <View style={styles.words}>
        <Blocks
          blocks={blocks}
          renderings={renderings}
          color={fg}
          variant="headline"
          interactive={false}
        />
        {state === 'selected' && <TapAPlace ink={fg} />}
      </View>
      {!large && resultMark}
      {can && !large && state !== 'selected' && (
        <Icon name="grip" color={mark} size={gripSize} strokeWidth={3} />
      )}
    </Tappable>
  );
}

// Its own component, so it takes the current theme when it appears.
function TapAPlace({ ink }: { ink: string }) {
  const { t } = useTranslation();
  return (
    <Text variant="caption" weight={700} color={ink}>
      {t('session.ordering.tapAPlace')}
    </Text>
  );
}

const styles = StyleSheet.create((theme) => ({
  tile: (backgroundColor: string) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    minHeight: 64,
    paddingVertical: theme.space.sm,
    paddingStart: theme.space.md,
    paddingEnd: theme.space.lg,
    borderRadius: theme.radius.lg,
    backgroundColor,
  }),
  edge: (state: OrderingRowState) => {
    if (state === 'picked' || state === 'selected')
      return { borderWidth: 3, borderColor: theme.colors.brand };
    if (state === 'revealed') return { borderWidth: 3, borderColor: theme.colors.success };
    if (state === 'disabled')
      return { borderWidth: 2, borderStyle: 'dashed', borderColor: theme.colors.borderStrong };
    if (state === 'idle' && theme.highContrast)
      return { borderWidth: 2, borderColor: theme.colors.border };
    return {};
  },
  start: { alignItems: 'center', gap: theme.space.sm },
  under: { alignSelf: 'flex-start' },
  number: (side: number, ink: string) => ({
    width: side,
    height: side,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
    borderWidth: 2,
    borderColor: ink,
  }),
  words: { flex: 1, gap: theme.space.xs },
}));

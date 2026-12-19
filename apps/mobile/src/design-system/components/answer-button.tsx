import type { PropsWithChildren, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { StyleSheet, useUnistyles, type UnistylesThemes } from 'react-native-unistyles';

import { useChromeSize, useLargeText } from '../use-large-text';
import { Icon } from './icon';
import { Tappable, type TappablePreview } from './tappable';
import { Text } from './text';

/**
 * `selected` is chosen by key 1 to 4 and waits for Enter (§9.2). `revealed` is the right answer
 * when another was chosen; `disabled` is every answer left over.
 */
export type AnswerState =
  'idle' | 'selected' | 'locked' | 'correct' | 'incorrect' | 'revealed' | 'disabled';

export interface AnswerButtonProps {
  /** The answer in words, for the screen reader. */
  label: string;
  state: AnswerState;
  /** Left out for a result that is only read, such as a typed answer's: then it is text, not a control. */
  onPress?: () => void;
  preview?: TappablePreview;
  /** A picture answer: drawn above the words, and framed by the tile's ink when locked (DS-03 8.2). */
  picture?: ReactNode;
}

type Theme = UnistylesThemes['light'];

const inksFor = ({ colors }: Theme, state: AnswerState) =>
  ({
    idle: { bg: colors.surfaceRaised, fg: colors.textPrimary, mark: colors.borderStrong },
    selected: { bg: colors.surfaceRaised, fg: colors.textPrimary, mark: colors.brand },
    locked: { bg: colors.brand, fg: colors.brandContrast, mark: colors.brandContrast },
    correct: { bg: colors.successFill, fg: colors.successOnFill, mark: colors.successOnFill },
    incorrect: { bg: colors.errorFill, fg: colors.errorOnFill, mark: colors.errorOnFill },
    revealed: { bg: colors.successTint, fg: colors.textPrimary, mark: colors.success },
    disabled: { bg: colors.surfaceSunken, fg: colors.textSecondary, mark: colors.borderStrong },
  })[state];

/** What a result lies over while it fades in: the state the tile was in before it. */
const before = { correct: 'locked', incorrect: 'locked', revealed: 'disabled' } as const;

const isResult = (state: AnswerState): state is keyof typeof before => state in before;

/** The ring at the tile's end: empty, chosen, or the result's tick or cross. */
function Mark({ state, ink, ground }: { state: AnswerState; ink: string; ground: string }) {
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  const size = useChromeSize(24);
  const { damping, stiffness } = theme.motion.snappy;
  const result = isResult(state);
  const filled = state === 'correct' || state === 'incorrect';
  return (
    <Animated.View
      key={state}
      entering={
        result
          ? (reduceMotion
              ? FadeIn.duration(theme.motion.fast.ms)
              : ZoomIn.springify()
                  .damping(damping)
                  .stiffness(stiffness)
                  .withInitialValues({ scale: 0.6 })
            ).reduceMotion(ReduceMotion.Never)
          : undefined
      }
      style={styles.mark(size, ink, filled)}
    >
      {(state === 'locked' || state === 'selected') && <View style={styles.dot(ink)} />}
      {result && (
        <Icon
          name={state === 'incorrect' ? 'x' : 'check'}
          color={filled ? ground : ink}
          size={size * 0.6}
          strokeWidth={3.2}
        />
      )}
    </Animated.View>
  );
}

/** One answer to choose, and then its result: in words, with a mark, and in colour (A11Y-05). */
export function AnswerButton({
  label,
  state,
  onPress,
  preview,
  picture,
  children,
}: PropsWithChildren<AnswerButtonProps>) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const large = useLargeText();
  const { bg, fg, mark } = inksFor(theme, state);
  const result = isResult(state);
  const said = result ? t(`answer.labels.${state}`, { answer: label }) : label;
  const tile = styles.tile(result ? inksFor(theme, before[state]).bg : bg);
  const content = (
    <>
      {/* The edge is drawn over the tile, so a thicker one never moves the words. */}
      <Animated.View
        key={result ? state : 'plain'}
        entering={
          result
            ? FadeIn.duration(theme.motion.fast.ms).reduceMotion(ReduceMotion.Never)
            : undefined
        }
        style={[styles.ground(bg), styles.edge(state)]}
      />
      {picture && <View style={styles.picture}>{picture}</View>}
      <View style={[styles.content, large && styles.stacked]}>
        {large && <Mark state={state} ink={mark} ground={bg} />}
        <View style={!large && styles.words}>
          {result && (
            <Text variant="footnote" weight={600} color={fg}>
              {t(`answer.${state}`)}
            </Text>
          )}
          {children}
        </View>
        {!large && <Mark state={state} ink={mark} ground={bg} />}
      </View>
    </>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={said} style={tile}>
        {content}
      </View>
    );
  }
  return (
    <Tappable
      label={said}
      onPress={onPress}
      ink={fg}
      disabled={state !== 'idle' && state !== 'selected'}
      selected={
        state === 'selected' ||
        state === 'locked' ||
        state === 'correct' ||
        state === 'incorrect' ||
        undefined
      }
      preview={preview}
      style={tile}
    >
      {content}
    </Tappable>
  );
}

/** The ink for what the tile holds. */
export function useAnswerInk(state: AnswerState) {
  const { theme } = useUnistyles();
  return inksFor(theme, state).fg;
}

const styles = StyleSheet.create((theme) => ({
  tile: (backgroundColor: string) => ({
    minHeight: Platform.select({
      android: theme.size.answerSessionAndroid,
      default: theme.size.answerSessionIphone,
    }),
    justifyContent: 'center',
    borderRadius: theme.radius.lg,
    boxShadow: theme.shadow.float,
    backgroundColor,
  }),
  ground: (backgroundColor: string) => ({
    ...StyleSheet.absoluteFillObject,
    borderRadius: theme.radius.lg,
    backgroundColor,
  }),
  edge: (state: AnswerState) => {
    if (state === 'revealed') return { borderWidth: 3, borderColor: theme.colors.success };
    if (state === 'selected') return { borderWidth: 3, borderColor: theme.colors.brand };
    if (state === 'disabled')
      return { borderWidth: 2, borderStyle: 'dashed', borderColor: theme.colors.borderStrong };
    if (state === 'idle' && theme.highContrast)
      return { borderWidth: 2, borderColor: theme.colors.border };
    return {};
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    paddingVertical: theme.space.md,
    paddingStart: theme.space.lg + theme.space.xs,
    paddingEnd: theme.space.lg,
  },
  picture: { padding: theme.space.sm, paddingBottom: 0 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: theme.space.sm },
  words: { flex: 1 },
  mark: (size: number, ink: string, filled: boolean) => ({
    width: size,
    height: size,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    borderWidth: 2,
    borderColor: ink,
    backgroundColor: filled ? ink : undefined,
  }),
  dot: (ink: string) => ({
    width: '50%',
    height: '50%',
    borderRadius: theme.radius.pill,
    backgroundColor: ink,
  }),
}));

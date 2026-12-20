import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, type TextInputProps, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle } from 'react-native-svg';

import { useScreenReader } from '../../lib/a11y/use-screen-reader';
import { useChromeSize } from '../use-large-text';
import { Icon } from './icon';
import { Text } from './text';

/** The last 5 s turn the timer to its warning look (DS-03 9.1). */
export const warnMs = 5000;
const stroke = 4;
const warnStroke = 6;

/** The time the arc draws: with Reduce Motion it steps once a second. */
export function shownMs(ms: number, stepped: boolean) {
  'worklet';
  return stepped ? Math.ceil(ms / 1000) * 1000 : ms;
}

export interface TimerRingProps {
  /** Milliseconds left; the caller runs it down linearly on the UI thread. */
  remaining: SharedValue<number>;
  /** The player's own limit, so Extended time measures the longer one. */
  limitMs: number;
  paused?: boolean;
  /** The time left while the clock stands still; undefined while it runs. */
  stoppedMs?: number;
  factor?: 1.5 | 2;
}

// Made at first render, not at import: expo-router's test library swaps Reanimated for an empty
// object, and every screen test imports this file through the design system.
const makeParts = () => ({
  AnimatedCircle: Animated.createAnimatedComponent(Circle),
  AnimatedInput: Animated.createAnimatedComponent(TextInput),
});
let parts: ReturnType<typeof makeParts> | undefined;

/**
 * The running seconds, as a read-only field the UI thread writes. A render (iOS) or a layout pass
 * (Android) puts the field back to its value at mount until the next second, so it shows only while
 * nothing renders.
 */
const Seconds = memo(function Seconds({ remaining }: { remaining: SharedValue<number> }) {
  const { theme } = useUnistyles();
  const { colors } = theme;
  const { AnimatedInput } = (parts ??= makeParts());
  const [mounted] = useState(() => String(Math.ceil(remaining.get() / 1000)));
  // `text` is not in TextInput's types, but the native field takes it (Reanimated's own pattern).
  const textProps = useAnimatedProps(
    () => ({ text: String(Math.ceil(remaining.get() / 1000)) }) as unknown as TextInputProps,
  );
  const inkStyle = useAnimatedStyle(() => ({
    color: remaining.get() <= warnMs ? colors.warningOnFill : colors.textPrimary,
  }));
  return (
    <AnimatedInput
      editable={false}
      pointerEvents="none"
      importantForAccessibility="no"
      maxFontSizeMultiplier={1.6}
      defaultValue={mounted}
      animatedProps={textProps}
      style={[styles.seconds, inkStyle]}
    />
  );
});

/**
 * The seconds left in a ring (DS-03 9.1). Nothing here renders per frame or per second: the arc,
 * the number and the warning look are UI-thread props of `remaining`. Only a running screen reader
 * makes a render each second, for the spoken value (§10.3).
 */

export function TimerRing({
  remaining,
  limitMs,
  paused = false,
  stoppedMs,
  factor,
}: TimerRingProps) {
  const { AnimatedCircle } = (parts ??= makeParts());
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { colors } = theme;
  const side = useChromeSize(40);
  const stepped = useReducedMotion();
  const screenReader = useScreenReader();

  const [runningSeconds, setSeconds] = useState(() => Math.ceil(remaining.get() / 1000));
  const seconds = stoppedMs === undefined ? runningSeconds : Math.ceil(stoppedMs / 1000);
  useAnimatedReaction(
    () => Math.ceil(remaining.get() / 1000),
    (now, before) => {
      if (screenReader && now !== before) scheduleOnRN(setSeconds, now);
    },
    [screenReader],
  );

  const radius = (side - warnStroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const look = (ms: number) => {
    'worklet';
    const warn = ms <= warnMs;
    return {
      width: warn ? warnStroke : stroke,
      color: paused ? colors.textSecondary : warn ? colors.warning : colors.brand,
    };
  };
  const trackProps = useAnimatedProps(() => ({ strokeWidth: look(remaining.get()).width }));
  const arcProps = useAnimatedProps(() => {
    const ms = remaining.get();
    const { width, color } = look(ms);
    const left = Math.min(1, Math.max(0, shownMs(ms, stepped) / limitMs));
    return { strokeWidth: width, stroke: color, strokeDashoffset: circumference * (1 - left) };
  });
  const fade = useSharedValue(0);
  useAnimatedReaction(
    () => remaining.get() <= warnMs && !paused,
    (warn, before) => {
      if (warn !== before) fade.set(warn ? withTiming(1, { duration: theme.motion.fast.ms }) : 0);
    },
    [paused],
  );
  const discStyle = useAnimatedStyle(() => {
    const ms = remaining.get();
    // One pulse a second: 1 up to 1.08 and back (DS-03 9.1).
    const pulse = stepped ? 0 : 1 - Math.abs(2 * ((ms % 1000) / 1000) - 1);
    return {
      opacity: fade.get(),
      transform: [{ scale: 1 + 0.08 * pulse }],
    };
  });

  const left = t('a11y.session.timer.left', { n: seconds });
  const text =
    seconds === 0
      ? t('a11y.session.timer.timeUp')
      : paused
        ? t('a11y.session.timer.paused', { n: seconds })
        : left;
  const label =
    factor === undefined
      ? t('a11y.session.timer.label')
      : `${t('a11y.session.timer.label')}. ${t('a11y.session.timer.extended', { factor })}`;

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      accessibilityLiveRegion="none"
      style={styles.root}
    >
      <View style={styles.ring(side)}>
        <Svg width={side} height={side} style={styles.turned}>
          <AnimatedCircle
            cx={side / 2}
            cy={side / 2}
            r={radius}
            fill="none"
            stroke={colors.track}
            animatedProps={trackProps}
          />
          <AnimatedCircle
            cx={side / 2}
            cy={side / 2}
            r={radius}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            animatedProps={arcProps}
          />
        </Svg>
        <Animated.View style={[styles.disc(side * 0.6), discStyle]} />
        {paused ? (
          <Icon name="pause" color={colors.textSecondary} size={side * 0.4} />
        ) : stoppedMs === undefined && !screenReader ? (
          <Seconds remaining={remaining} />
        ) : (
          <TextInput
            editable={false}
            pointerEvents="none"
            importantForAccessibility="no"
            maxFontSizeMultiplier={1.6}
            value={String(seconds)}
            style={[styles.seconds, styles.ink(seconds * 1000 <= warnMs)]}
          />
        )}
      </View>
      {factor !== undefined && (
        <Text variant="caption" weight={700} chrome color={colors.textSecondary}>
          {t('session.timer.extended.mark', { factor })}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { alignItems: 'center' },
  ring: (side: number) => ({
    width: side,
    height: side,
    alignItems: 'center',
    justifyContent: 'center',
  }),
  turned: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  disc: (diameter: number) => ({
    position: 'absolute',
    width: diameter,
    height: diameter,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.warningFill,
  }),
  ink: (warn: boolean) => ({
    color: warn ? theme.colors.warningOnFill : theme.colors.textPrimary,
  }),
  seconds: {
    padding: 0,
    textAlign: 'center',
    fontFamily: theme.type.footnote.fontFamily.replace(/-\w+$/, '-Bold'),
    fontSize: theme.type.footnote.fontSize,
    fontVariant: ['tabular-nums'],
  },
}));

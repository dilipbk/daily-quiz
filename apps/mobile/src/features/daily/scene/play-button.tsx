import type { TodayColors } from '@repo/design-tokens';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import Svg, { Circle, Path } from 'react-native-svg';

import { Text } from '../../../design-system/components';
import { useLargeText } from '../../../design-system/use-large-text';
import { haptics } from '../../../lib/haptics';

/** `find` has nothing left to play, so it is an outline on the sea; `wait` can't be pressed yet. */
export type PlayKind = 'play' | 'retry' | 'wait' | 'find';

export interface PlayButtonProps {
  kind: PlayKind;
  label: string;
  onPress: () => void;
  colors: TodayColors;
}

const lipHeight = 8;
/** How far the face sinks into its lip. */
const sink = 6;

function Glyph({ kind, color }: { kind: PlayKind; color: string }) {
  const line = {
    fill: 'none',
    stroke: color,
    strokeWidth: 3,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {kind === 'play' && (
        <Path
          d="M7 6.1C7 4.8 8.4 4 9.5 4.7L18.5 10.6C19.5 11.3 19.5 12.8 18.5 13.5L9.5 19.4C8.4 20.1 7 19.3 7 18Z"
          fill={color}
        />
      )}
      {kind === 'retry' && <Path d="M19 12a7 7 0 1 1-2.3-5.2M17.5 3v4.3h-4.3" {...line} />}
      {kind === 'find' && <Path d="M5 11a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M15.8 15.8l4 4" {...line} />}
      {kind === 'wait' &&
        [5, 12, 19].map((x) => <Circle key={x} cx={x} cy={12} r={2.4} fill={color} />)}
    </Svg>
  );
}

/** Play: the only thing on Today drawn as a button (ADR 0137 decision 2). */
export function PlayButton({ kind, label, onPress, colors }: PlayButtonProps) {
  const { theme } = useUnistyles();
  const large = useLargeText();
  const [held, setHeld] = useState(false);
  const [focused, setFocused] = useState(false);
  const waits = kind === 'wait';
  const looks = {
    play: { face: colors.play, lip: colors.playLip, ink: colors.onPlay },
    // In high contrast the wave is too light for its words.
    wait: {
      face: theme.highContrast ? colors.sea : colors.wave,
      lip: colors.seabed,
      ink: colors.onSea,
    },
    find: { face: colors.sea, lip: colors.onSea, ink: colors.onSea },
  };
  const { face, lip, ink } = looks[kind === 'retry' ? 'play' : kind];
  const edge =
    kind === 'find'
      ? { borderWidth: 3, borderColor: colors.onSea }
      : theme.highContrast && { borderWidth: 2, borderColor: theme.colors.textPrimary };
  // eslint-disable-next-line repo/tokens-only-styles -- a highlight on the paper, not a lift
  const shine = !waits && kind !== 'find' && { boxShadow: `inset 0 4px 0 ${colors.playShine}` };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: waits, busy: waits }}
      disabled={waits}
      onPressIn={() => {
        setHeld(true);
      }}
      onPressOut={() => {
        setHeld(false);
      }}
      onFocus={() => {
        setFocused(true);
      }}
      onBlur={() => {
        setFocused(false);
      }}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={[styles.button, focused && styles.focused]}
    >
      <View style={[styles.paper, styles.lip, { backgroundColor: lip }, edge]} />
      <View
        style={[
          styles.paper,
          styles.face,
          large && styles.largeFace,
          { backgroundColor: face },
          shine,
          edge,
          held && { transform: [{ translateY: sink }] },
        ]}
      >
        <Text variant="title3" color={ink} style={styles.label}>
          {label}
        </Text>
        {!large && (
          <View style={[styles.disc, { backgroundColor: ink }]}>
            <Glyph kind={kind} color={face} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  button: { paddingBottom: lipHeight },
  focused: {
    borderRadius: theme.radius.xl,
    outlineWidth: 3,
    outlineOffset: 3,
    outlineStyle: 'solid',
    outlineColor: theme.colors.textPrimary,
  },
  paper: theme.cutPaper.hero,
  lip: { position: 'absolute', top: lipHeight, left: 0, right: 0, bottom: 0 },
  face: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.sm,
    padding: theme.space.sm,
    paddingLeft: theme.space.lg,
  },
  largeFace: { paddingVertical: theme.space.md, paddingRight: theme.space.lg },
  label: { flexShrink: 1 },
  disc: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

import { primitiveColor, themes, type TodayColors } from '@repo/design-tokens';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Circle, G, Text as SvgText } from 'react-native-svg';

import { Tappable, Text } from '../../../design-system/components';
import { useLargeText } from '../../../design-system/use-large-text';
import { Drawing } from './picture';

export interface SeatProps {
  art: 'bottle' | 'challenge' | 'daily5' | 'eight' | 'quiz' | 'score';
  label: string;
  /** The second line. */
  detail?: string;
  spoken: string;
  onPress: () => void;
  colors: TodayColors;
  /** The first letter of the friend's name, on the letter in the bottle. */
  initial?: string;
  /** Today's score, on the card. */
  score?: { text: string; marks: readonly boolean[] };
}

const ink = primitiveColor('neutral.950');
// In their drawings' units: these words grow with the drawing.
const font = {
  textAnchor: 'middle',
  fontFamily: themes.light.type.title1.fontFamily,
  fill: ink,
} as const;
const scoreSize = 25;
const initialSize = 18;

/** The words and dots of the score card, in its drawing's units. */
function Score({ text, marks }: NonNullable<SeatProps['score']>) {
  return (
    <G transform="rotate(-8)">
      <SvgText transform="translate(0 -1)" fontSize={scoreSize} {...font}>
        {text}
      </SvgText>
      {marks.map((right, index) => (
        <Circle
          key={index}
          cx={(index % 4) * 10 - 15}
          cy={index < 4 ? 11 : 21}
          r={right ? 3.8 : 2.8}
          fill={right ? ink : 'none'}
          stroke={ink}
          strokeWidth={right ? 0 : 2}
        />
      ))}
    </G>
  );
}

/** One of the two things on the seabed (ADR 0137 decision 3): a labelled object, a full-size button. */
export function Seat({ art, label, detail, spoken, onPress, colors, initial, score }: SeatProps) {
  const large = useLargeText();
  const size = large ? 88 : 64;
  const mark = large ? 24 : 16;
  return (
    <Tappable
      label={spoken}
      onPress={onPress}
      ink={colors.onSea}
      ring={colors.onSea}
      style={[styles.seat, large && styles.large]}
    >
      <View style={{ width: size, height: size }}>
        <Drawing art={`seabed-${art}`} width={size} height={size} colors={colors} room={8}>
          {initial !== undefined && (
            <SvgText transform="rotate(16) translate(0 19)" fontSize={initialSize} {...font}>
              {initial}
            </SvgText>
          )}
          {score && <Score {...score} />}
        </Drawing>
        {score ? (
          <View style={StyleSheet.absoluteFill}>
            <Drawing art="seabed-share" width={size} height={size} colors={colors} />
          </View>
        ) : (
          <View style={styles.mark}>
            <Drawing
              art={art === 'bottle' ? 'seat-send' : 'seat-play'}
              // The mark's white edge is outside its size.
              width={(mark * 32) / 24}
              height={(mark * 32) / 24}
              colors={colors}
            />
          </View>
        )}
      </View>
      <View style={large ? undefined : styles.words}>
        <Text
          variant="callout"
          weight={600}
          color={colors.onSea}
          numberOfLines={large ? undefined : 2}
          textBreakStrategy="balanced"
          style={large ? undefined : styles.centred}
        >
          {label}
        </Text>
        {detail !== undefined && (
          <Text variant="footnote" color={colors.onSea} style={large ? undefined : styles.centred}>
            {detail}
          </Text>
        )}
      </View>
    </Tappable>
  );
}

const styles = StyleSheet.create((theme) => ({
  seat: {
    width: 124,
    minHeight: 88,
    alignItems: 'center',
    gap: theme.space.xs,
    borderRadius: theme.radius.md,
    // A name may be a little wider than the object's place.
    overflow: 'visible',
  },
  large: { width: '100%', minHeight: 96, alignItems: 'flex-start' },
  mark: { position: 'absolute', right: -3, bottom: -3 },
  words: { marginHorizontal: -theme.space.xs, maxWidth: 132 },
  centred: { textAlign: 'center' },
}));

import { primitiveColor, themes, type TodayColors } from '@repo/design-tokens';
import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

import { armGeo, gripOf, raisedHands, restingHands } from './arm-geo';
import { artColor } from './art-color';
import type { Octo } from './octo';
import { todayArt } from './today-art';

// Today's picture in its 390 by 844 units, drawn as ADR 0138 decides: each part that will move is
// one small `Svg` in a view of its own, only as large as the part.

type Art = keyof typeof todayArt;
/** Left, top, width and height. */
type Box = readonly [number, number, number, number];

/** Octo is a little smaller than it was drawn, about the point between its arms. */
const octoScale = 0.94;
const octoCenter = { x: 195, y: 420 } as const;
const sunBox: Box = [45, 168, 300, 300];
/** From the sun's top to under the lowest hand. */
const octoReach = 400;
const bodyBox: Box = [84, 194, 222, 236];
const faceBox: Box = [110, 240, 170, 125];
const raysBox: Box = [0, 350, 390, 350];
/** The crests of the wave and the sea; below them there is only the sea's colour. */
const crests = { top: 304, bottom: 366 } as const;
/** From the highest weed to the drawing's foot. */
const seabedBox: Box = [0, 540, 390, 304];

/** The number on the next question's mark, in the picture's units: it grows with the picture. */
const markSize = 16;
const extraBold = 800;
/** Words that are part of a drawing. Without the weight iOS draws the family's regular one. */
export const drawnWords = {
  textAnchor: 'middle',
  fontFamily: themes.light.type.title1.fontFamily,
  fontWeight: extraBold,
  fill: primitiveColor('neutral.950'),
} as const;

/** The crests repeat every 65 units; this many to the left, the waves go on past a wide page. */
const moreWaves = -5 * 65;

function Paths({ art, colors }: { art: Art; colors: TodayColors }) {
  return todayArt[art].paths.map((path, index) => (
    <Path
      key={index}
      {...path}
      fill={artColor(path.fill, colors)}
      stroke={'stroke' in path ? artColor(path.stroke, colors) : undefined}
    />
  ));
}

/** A small drawing beside the words, such as the streak's flame. `color` is its currentColor. */
export function Drawing({
  art,
  width,
  height,
  colors,
  color,
  room = 0,
  children,
}: PropsWithChildren<{
  art: Art;
  width: number;
  height: number;
  colors: TodayColors;
  color?: string;
  /** How far the art goes past its box, in its own units: it is drawn there, and takes no space. */
  room?: number;
}>) {
  const [left = 0, top = 0, across = 0, down = 0] = todayArt[art].viewBox.split(' ').map(Number);
  const past = (room * width) / across;
  return (
    <Svg
      width={width + 2 * past}
      height={height + 2 * past}
      viewBox={[left - room, top - room, across + 2 * room, down + 2 * room].join(' ')}
      color={color}
      style={room > 0 && { margin: -past }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Paths art={art} colors={colors} />
      {children}
    </Svg>
  );
}

const at = (x: number, y: number, size: number) =>
  `translate(${String(x)} ${String(y)}) scale(${String(size)})`;

/** One moving part: a box of the picture, `unit` points to each of its units. */
function Part({ box, unit, children }: PropsWithChildren<{ box: Box; unit: number }>) {
  const [left, top, width, height] = box;
  return (
    <View style={[styles.part, { left: left * unit, top: top * unit }]}>
      <Svg width={width * unit} height={height * unit} viewBox={box.join(' ')}>
        {children}
      </Svg>
    </View>
  );
}

/** The box around outlines of straight lines, with room for the tip's end and an outline. */
function boxAround(outlines: readonly string[], room = 10): Box {
  const numbers = outlines.flatMap((d) => (d.match(/-?[\d.]+/g) ?? []).map(Number));
  const xs = numbers.filter((_, index) => index % 2 === 0);
  const ys = numbers.filter((_, index) => index % 2 === 1);
  const [left, top] = [Math.min(...xs) - room, Math.min(...ys) - room];
  return [left, top, Math.max(...xs) + room - left, Math.max(...ys) + room - top];
}

// Back to front: the four arms behind, then the four before them.
const behind = [0, 7, 2, 5];
const armOrder = [...behind, 1, 6, 3, 4];

function OctoParts({
  octo: { face, pupils, raised, held },
  unit,
  colors,
  outline,
}: {
  octo: Octo;
  unit: number;
  colors: TodayColors;
  outline: string | undefined;
}) {
  const hands = raised ? raisedHands : restingHands;
  const arms = hands.map((hand, arm) => {
    const back = behind.includes(arm);
    return {
      hand,
      geo: armGeo(arm, hand, gripOf(held[arm]?.size)),
      fill: back ? colors.octoBack : colors.octo,
      shade: back ? colors.octoBackShade : colors.octoMid,
      under: back ? colors.octoBackUnder : colors.octoUnder,
      suckers: back ? colors.octoBackShade : colors.octoDot,
    };
  });
  const edge = (d: string) =>
    outline && <Path d={d} fill="none" stroke={outline} strokeWidth={7} strokeLinejoin="round" />;
  return (
    <>
      {armOrder.map((index) => {
        const arm = arms[index];
        if (!arm) return null;
        const { geo, fill, shade, under, suckers } = arm;
        const curl = [geo.mid, geo.tip.slice(0, geo.tip.indexOf('Z'))];
        return (
          <Part key={index} box={boxAround(outline ? [geo.arm, ...curl] : [geo.arm])} unit={unit}>
            {edge(geo.arm)}
            {edge(geo.mid)}
            {edge(geo.tip)}
            <Path d={geo.arm} fill={fill} />
            <Path d={geo.armShade} fill={shade} />
            <Path d={geo.armUnder} fill={under} />
            <Path d={geo.suckers} fill={suckers} />
          </Part>
        );
      })}
      <Part box={bodyBox} unit={unit}>
        {edge(todayArt['octo-body'].paths[0].d)}
        <Paths art="octo-body" colors={colors} />
      </Part>
      <Part box={faceBox} unit={unit}>
        {pupils && (
          <>
            <Paths art="octo-eyes" colors={colors} />
            <G transform={`translate(${pupils.join(' ')})`}>
              <Paths art="octo-pupils" colors={colors} />
            </G>
          </>
        )}
        <Paths art={`octo-face-${face}`} colors={colors} />
      </Part>
      {arms.map(({ geo, hand: [x, y], fill, shade }, index) => {
        const thing = held[index];
        // The drawing of a held thing reaches 34 units from its middle, the Daily 5's 48.
        const reach = (thing?.art === 'seabed-daily5' ? 48 : 34) * (thing?.size ?? 0);
        const corners = [x - reach, y - reach, x + reach, y + reach].join(' ');
        return (
          <Part
            key={index}
            box={boxAround([geo.mid, geo.tip.slice(0, geo.tip.indexOf('Z')), corners])}
            unit={unit}
          >
            <Path d={geo.mid} fill={fill} />
            <Path d={geo.midShade} fill={shade} />
            {thing?.art && (
              <G transform={at(x, y, thing.size)}>
                <Paths art={thing.art} colors={colors} />
              </G>
            )}
            <Path d={geo.tip} fill={fill} />
            <Path d={geo.tipShade} fill={shade} />
          </Part>
        );
      })}
      {arms.map(({ hand: [x, y] }, index) => {
        const mark = held[index]?.mark;
        if (!mark) return null;
        const [across, down, size] = mark === 'next' ? [24, -25, 1] : [15, -14, 0.86];
        const middle = { x: x + (index < 4 ? across : -across), y: y + down };
        const reach = 15 * size;
        return (
          <Part
            key={index}
            box={[middle.x - reach, middle.y - reach, 2 * reach, 2 * reach]}
            unit={unit}
          >
            <G transform={at(middle.x, middle.y, size)}>
              <Paths art={`mark-${mark}`} colors={colors} />
              {mark === 'next' && (
                <SvgText transform="translate(0 5.5)" fontSize={markSize} {...drawnWords}>
                  {index + 1}
                </SvgText>
              )}
            </G>
          </Part>
        );
      })}
    </>
  );
}

/** The sun, the sea and Octo with today's questions (ADR 0137), over a sky the screen paints. */
export function Picture({
  octo,
  label,
  colors,
  outline,
  rise,
  goalMet,
  width,
  place: { scale, left, top },
}: {
  octo: Octo;
  /** The spoken text of the whole picture. */
  label: string;
  colors: TodayColors;
  /** The colour of the line around Octo in high contrast. */
  outline?: string;
  /** How far the sea stands above its lowest level (`seaRiseOf`). */
  rise: number;
  goalMet: boolean;
  /** The page's width, in points: the sea and the rays go on past the picture. */
  width: number;
  /** Where the picture goes on the page, from `placeScene`. */
  place: { scale: number; left: number; top: number };
}) {
  const fromCenter = (center: number) => center * (1 - octoScale) * scale;
  return (
    <>
      <View style={[StyleSheet.absoluteFill, styles.clip]}>
        <View style={[styles.part, { left, top }]}>
          <Part box={sunBox} unit={scale}>
            {/* Under the goal's sea the sun is as dark as the wave. */}
            <Paths art="scene-sun" colors={goalMet ? { ...colors, sun: colors.wave } : colors} />
          </Part>
        </View>
        <View style={[styles.part, { left, top, transform: [{ translateY: -rise * scale }] }]}>
          <Part
            // One unit past the page, so rounding leaves no line of sky at its edge.
            box={[-left / scale, crests.top, width / scale + 1, crests.bottom - crests.top]}
            unit={scale}
          >
            <G transform={at(moreWaves, 0, 1)}>
              <Paths art="scene-wave" colors={colors} />
            </G>
            <Paths art="scene-wave" colors={colors} />
            <G transform={at(moreWaves, 0, 1)}>
              <Paths art="scene-sea" colors={colors} />
            </G>
            <Paths art="scene-sea" colors={colors} />
          </Part>
          <View
            style={[
              styles.part,
              styles.deep,
              // Up to the drawing's last row, so no seam shows.
              { left: -left, width, top: (crests.bottom - 1) * scale, backgroundColor: colors.sea },
            ]}
          />
        </View>
        <View style={[styles.part, { left: 0, top: top + raysBox[1] * scale }]}>
          <Svg
            width={width}
            height={raysBox[3] * scale}
            viewBox={raysBox.join(' ')}
            preserveAspectRatio="none"
          >
            <Paths art="scene-rays" colors={colors} />
          </Svg>
        </View>
        <View
          style={[
            styles.part,
            { left: left + fromCenter(octoCenter.x), top: top + fromCenter(octoCenter.y) },
          ]}
        >
          <OctoParts octo={octo} unit={octoScale * scale} colors={colors} outline={outline} />
        </View>
      </View>
      {/* Its own box beside the page's: TalkBack reads from the top, and the words come first. */}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        style={[
          styles.part,
          {
            left: left + sunBox[0] * scale,
            top: top + sunBox[1] * scale,
            width: sunBox[2] * scale,
            height: octoReach * scale,
          },
        ]}
      />
    </>
  );
}

/** The seabed at the largest text: a low dune, with no weeds behind the words. */
const dune = { d: 'M0 14C60-4 130 2 195 10C270 19 330 4 390-4V60H0Z', height: 60 } as const;

/**
 * The seabed over the picture's foot. `top` is where the 844 units of the picture would start, or
 * where a plain seabed itself starts.
 */
export function Seabed({
  colors,
  width,
  top,
  plain = false,
}: {
  colors: TodayColors;
  width: number;
  top: number;
  plain?: boolean;
}) {
  const [, start, , height] = plain ? [0, 0, 390, dune.height] : seabedBox;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.part, { left: 0, right: 0, top: top + start, bottom: 0 }]}
    >
      {/* A longer screen's foot, up to the drawing's last row. */}
      <View style={[styles.sand, { top: height - 1, backgroundColor: colors.seabed }]} />
      <Svg
        width={width}
        height={height}
        viewBox={`0 ${String(start)} 390 ${String(height)}`}
        preserveAspectRatio="none"
      >
        {plain ? (
          <Path d={dune.d} fill={colors.seabed} />
        ) : (
          <Paths art="scene-seabed" colors={colors} />
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  part: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  // Longer than any page, also when the sea has risen to cover it.
  deep: { height: 3000 },
  sand: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});

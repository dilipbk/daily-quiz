import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { useUnistyles } from 'react-native-unistyles';

// The stand-in from docs/design/checks/ds-04/lib.mjs, until DS-12 delivers the art.
const arms = {
  idle: 'M22 88q-8 12 2 20M40 96q-4 12 4 16M60 98v16M80 96q4 12-4 16M98 88q8 12-2 20',
  happy: 'M20 80q-14-10-12-26M40 96q-4 12 4 16M60 98v16M80 96q4 12-4 16M100 80q14-10 12-26',
  sad: 'M22 92q-12 6-16 16M40 98q-6 8-14 12M60 100v12M80 98q6 8 14 12M98 92q12 6 16 16',
  sleeping: 'M22 92q-12 6-16 16M40 98q-6 8-14 12M60 100v12M80 98q6 8 14 12M98 92q12 6 16 16',
};

export type MascotPose = keyof typeof arms;

function Face({ pose, body, eyes }: { pose: MascotPose; body: string; eyes: string }) {
  const line = { fill: 'none', stroke: eyes, strokeLinecap: 'round' } as const;
  if (pose === 'sleeping')
    return (
      <>
        <Path
          d="M92 14h10l-10 12h10M106 2h7l-7 8h7"
          {...line}
          stroke={body}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Path d="M38 52q8 7 16 0M66 52q8 7 16 0" {...line} strokeWidth={4.5} />
      </>
    );
  if (pose === 'happy')
    return (
      <>
        <Path d="M38 54q8-9 16 0M66 54q8-9 16 0" {...line} strokeWidth={4.5} />
        <Path d="M50 68q10 9 20 0" {...line} strokeWidth={4} />
      </>
    );
  const pupilY = pose === 'sad' ? 56 : 53;
  return (
    <>
      <Ellipse cx={46} cy={50} rx={9} ry={11} fill={eyes} />
      <Ellipse cx={74} cy={50} rx={9} ry={11} fill={eyes} />
      <Circle cx={48} cy={pupilY} r={4.5} fill={body} />
      <Circle cx={76} cy={pupilY} r={4.5} fill={body} />
      {pose === 'sad' && <Path d="M52 74q8-6 16 0" {...line} strokeWidth={4} />}
    </>
  );
}

/** Decorative and static at MVP (DS-03 13.8), so the screen reader skips it. */
export function Mascot({
  pose = 'idle',
  size = 96,
  body,
  eyes,
}: {
  pose?: MascotPose;
  size?: number;
  /** The brand's colours unless given, such as ink on a paper. */
  body?: string;
  eyes?: string;
}) {
  const { colors } = useUnistyles().theme;
  const bodyColor = body ?? colors.brand;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={arms[pose]} fill="none" stroke={bodyColor} strokeWidth={11} strokeLinecap="round" />
      <Path d="M18 92C18 20 102 20 102 92Z" fill={bodyColor} />
      <Face pose={pose} body={bodyColor} eyes={eyes ?? colors.brandContrast} />
    </Svg>
  );
}

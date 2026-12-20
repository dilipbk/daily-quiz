import Svg, { Path } from 'react-native-svg';
import { useUnistyles } from 'react-native-unistyles';

export type StreakState = 'lit' | 'inactive' | 'frozen';

/**
 * The streak's flame: solid once today counts, an outline otherwise, in the frozen colour when a
 * freeze holds it (DS-03 12.1). Decorative: the words beside it say the streak.
 */
export function StreakFlame({
  size = 26,
  state = 'lit',
  color,
}: {
  size?: number;
  state?: StreakState;
  /** The state's colour unless given, such as a paper's ink. */
  color?: string;
}) {
  const { colors } = useUnistyles().theme;
  const ink =
    color ?? { lit: colors.streak, inactive: colors.textSecondary, frozen: colors.info }[state];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path
        d="M12.4 2.5c.6 3.2 2.3 4.6 3.8 6.4 1.4 1.7 2.3 3.5 2.3 5.6a6.5 6.5 0 0 1-13 0c0-1.9.8-3.6 2-4.9.2 1.5.8 2.5 1.8 3 .1-3.6 1-7.2 3.1-10.1z"
        fill={state === 'lit' ? ink : 'none'}
        stroke={state === 'lit' ? 'none' : ink}
        strokeWidth={1.8}
      />
    </Svg>
  );
}

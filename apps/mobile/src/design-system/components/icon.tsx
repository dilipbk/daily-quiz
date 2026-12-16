import Svg, { Path } from 'react-native-svg';

// From `IC` in docs/design/checks/ds-04/lib.mjs: 24-unit strokes, drawn alike on both platforms (ADR 0120).
const paths = {
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  play: 'M8 5.5v13l10.5-6.5z',
  share: 'M12 15V4M8 7.5l4-4 4 4M6 11.5v7A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5v-7',
  alert: 'M12 4l9 15.5H3zM12 10v4.5M12 17.2v.1',
  offline:
    'M3 3l18 18M5 12.5a10 10 0 0 1 4-2.6M19 12.5a10 10 0 0 0-5.5-3M8.5 16a5 5 0 0 1 7 0M12 19.5v.1',
  reload: 'M19 12a7 7 0 1 1-2.5-5.4M19 4v4h-4',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  // Three quarters of a ring: the loading mark.
  spinner: 'M12 3.5a8.5 8.5 0 1 0 8.5 8.5',
};

export type IconName = keyof typeof paths;

/** A decorative mark: the words beside it are the label, so the screen reader skips it. */
export function Icon({
  name,
  color,
  size = 20,
}: {
  name: IconName;
  color: string;
  size?: number | `${number}%`;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={paths[name]} />
    </Svg>
  );
}

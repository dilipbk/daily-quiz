import Svg, { Path } from 'react-native-svg';

// From `IC` in docs/design/checks/ds-04/lib.mjs: 24-unit strokes, drawn alike on both platforms (ADR 0120).
const paths = {
  x: 'M6 6l12 12M18 6L6 18',
  snow: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevron: 'M9 5l7 7-7 7',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  pause: 'M9 6v12M15 6v12',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  play: 'M8 5.5v13l10.5-6.5z',
  share: 'M12 15V4M8 7.5l4-4 4 4M6 11.5v7A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5v-7',
  alert: 'M12 4l9 15.5H3zM12 10v4.5M12 17.2v.1',
  offline:
    'M3 3l18 18M5 12.5a10 10 0 0 1 4-2.6M19 12.5a10 10 0 0 0-5.5-3M8.5 16a5 5 0 0 1 7 0M12 19.5v.1',
  reload: 'M19 12a7 7 0 1 1-2.5-5.4M19 4v4h-4',
  grip: 'M9 6v.1M15 6v.1M9 12v.1M15 12v.1M9 18v.1M15 18v.1',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  // The header and the tab bar (DS-13): from docs/design/checks/ds-13/g-chrome.mjs and DS-04's `IC`.
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  compass: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM15.5 8.5l-2 5-5 2 2-5z',
  trophy:
    'M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5c0 2.4 1.2 3.8 3.2 4M16 6h3c0 2.4-1.2 3.8-3.2 4M12 13v4M8.5 20h7',
  user: 'M12 5.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2zM5 19.5c1-3.4 3.6-5 7-5s6 1.6 7 5',
  back: 'M19 12H5M11 6l-6 6 6 6',
  search: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM16 16l4.5 4.5',
  dots: 'M12 5.5v.1M12 12v.1M12 18.5v.1',
  keyboard: 'M3.5 7h17v10h-17zM7 10.5v.1M10.5 10.5v.1M14 10.5v.1M17 10.5v.1M8 14h8',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13.5l1.6 1.2-2 3.5-1.9-.8a7.6 7.6 0 0 1-2 1.2L14.8 20.6h-4l-.3-2a7.6 7.6 0 0 1-2-1.2l-1.9.8-2-3.5 1.6-1.2a7.7 7.7 0 0 1 0-2.4L3.6 9.3l2-3.5 1.9.8a7.6 7.6 0 0 1 2-1.2l.3-2h4l.3 2a7.6 7.6 0 0 1 2 1.2l1.9-.8 2 3.5-1.6 1.2a7.7 7.7 0 0 1 0 2.4z',
  // The domains' marks.
  flask: 'M9 3h6M10 3v6l-4.6 8.2A2 2 0 0 0 7.2 20h9.6a2 2 0 0 0 1.8-2.8L14 9V3M7.8 14.5h8.4',
  sums: 'M5 7h6M8 4v6M14 7h5M5 14l5 5M10 14l-5 5M14 16h5M14 19h5',
  chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  pot: 'M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM3 10h18M9 6c0-1.5 1.5-1.5 1.5-3M13.5 6c0-1.5 1.5-1.5 1.5-3',
  column: 'M5 20h14M6 8h12M8 8v12M12 8v12M16 8v12M12 3l7 5H5z',
  globe:
    'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17',
  palette:
    'M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8H18a3 3 0 0 0 2.5-3.5A8.5 8.5 0 0 0 12 3.5zM8 11v.1M11 7.5v.1M15.5 8.5v.1',
  letters: 'M4 18l4-11 4 11M5.5 14.5h5M15 18v-7M15 14.5a3 3 0 1 1 6 0V18',
  leaf: 'M5 19c0-9 5-14 14-14 0 9-5 14-14 14zM5 19l8-8',
  ball: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM5 7.5c4 2 4 7 0 9M19 7.5c-4 2-4 7 0 9',
  film: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4',
  // Three quarters of a ring: the loading mark.
  spinner: 'M12 3.5a8.5 8.5 0 1 0 8.5 8.5',
};

export type IconName = keyof typeof paths;

/** A decorative mark: the words beside it are the label, so the screen reader skips it. */
export function Icon({
  name,
  color,
  size = 20,
  strokeWidth = 2.4,
  filled = false,
}: {
  name: IconName;
  color: string;
  size?: number | `${number}%`;
  strokeWidth?: number;
  filled?: boolean;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={paths[name]} />
    </Svg>
  );
}

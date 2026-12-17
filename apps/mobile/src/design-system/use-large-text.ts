import { useWindowDimensions } from 'react-native';

/** True at the accessibility text sizes: Android 1.5 and up, iPhone AX1 (1.786) and up (ADR 0115). */
export function useLargeText() {
  return useWindowDimensions().fontScale >= 1.5;
}

/** A mark's size beside text: it grows with the text as chrome does, up to 1.6 times (A11Y-03). */
export function useChromeSize(size: number) {
  return size * Math.min(useWindowDimensions().fontScale, 1.6);
}

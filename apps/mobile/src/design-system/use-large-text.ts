import { useWindowDimensions } from 'react-native';

/** True at the accessibility text sizes: Android 1.5 and up, iPhone AX1 (1.786) and up (ADR 0115). */
export function useLargeText() {
  return useWindowDimensions().fontScale >= 1.5;
}

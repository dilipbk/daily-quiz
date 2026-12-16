import { Dimensions } from 'react-native';

/** Tests only: the system text size every component reads. Jest's own default is 2, a large text. */
export function setFontScale(fontScale: number) {
  const window = { width: 390, height: 844, scale: 3, fontScale };
  Dimensions.set({ window, screen: window });
}

import { useFonts } from 'expo-font';

import figtreeBold from '../../../assets/fonts/Figtree-Bold.ttf';
import figtreeExtraBold from '../../../assets/fonts/Figtree-ExtraBold.ttf';
import figtreeSemiBold from '../../../assets/fonts/Figtree-SemiBold.ttf';
import interBold from '../../../assets/fonts/Inter-Bold.ttf';
import interMedium from '../../../assets/fonts/Inter-Medium.ttf';
import interRegular from '../../../assets/fonts/Inter-Regular.ttf';

// The plugin does nothing on web. Each name is the family the type tokens use.
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    'Figtree-SemiBold': figtreeSemiBold,
    'Figtree-Bold': figtreeBold,
    'Figtree-ExtraBold': figtreeExtraBold,
    'Inter-Regular': interRegular,
    'Inter-Medium': interMedium,
    'Inter-Bold': interBold,
  });
  // A font that fails to load must not blank the page: the fallback face renders.
  return loaded || error !== null;
}

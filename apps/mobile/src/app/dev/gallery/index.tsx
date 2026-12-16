import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

// A `require` in a `__DEV__` branch is cut from a production bundle with its whole module graph (§12.9).
const Gallery: ComponentType = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- an import would ship the gallery
    (require('../../../features/gallery') as typeof import('../../../features/gallery'))
      .GalleryIndex
  : () => <Redirect href="/" />;

export default Gallery;

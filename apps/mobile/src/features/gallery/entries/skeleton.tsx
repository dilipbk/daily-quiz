import { Skeleton } from '../../../design-system/components';
import { noop, type GalleryEntry } from '../entry';

export const skeletonEntry: GalleryEntry = {
  'card, first 3 s': () => <Skeleton shape="card" />,
  'card, after 3 s': () => <Skeleton shape="card" slow="loading" />,
  'card, after 6 s': () => <Skeleton shape="card" slow="slow" onRetry={noop} />,
  'list rows': () => <Skeleton shape="rows" />,
  'text lines': () => <Skeleton shape="text" />,
};

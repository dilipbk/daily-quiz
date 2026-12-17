import { ErrorState, Skeleton } from '../../../design-system/components';
import { Frame, noop, type GalleryEntry } from '../entry';

export const skeletonEntry: GalleryEntry = {
  'card, first 3 s': () => <Skeleton shape="card" />,
  'card, after 3 s': () => <Skeleton shape="card" slow="loading" />,
  'card, after 6 s': () => <Skeleton shape="card" slow="slow" onRetry={noop} />,
  'card, handed over to ErrorState at 10 s': () => (
    <Frame tall>
      <ErrorState
        title="We couldn’t load today’s quiz"
        body="Check your connection and try again."
        action={{ label: 'Try again', onPress: noop }}
      />
    </Frame>
  ),
  quiz: () => <Skeleton shape="quiz" />,
  'list rows': () => <Skeleton shape="rows" />,
  'text lines': () => <Skeleton shape="text" />,
};

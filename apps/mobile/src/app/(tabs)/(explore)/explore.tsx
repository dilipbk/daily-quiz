import { PickUp } from '../../../features/daily';
import { PlaceholderScreen } from '../../../features/shell';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function ExploreRoute() {
  return (
    <PlaceholderScreen>
      <PickUp />
    </PlaceholderScreen>
  );
}

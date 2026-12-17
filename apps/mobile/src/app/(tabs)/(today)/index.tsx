import { TodayScreen } from '../../../features/daily';
import { PlaceholderScreen } from '../../../features/shell';
import { useFlag } from '../../../lib/flags/flags';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function TodayRoute() {
  return useFlag('globalDaily') ? <TodayScreen /> : <PlaceholderScreen />;
}

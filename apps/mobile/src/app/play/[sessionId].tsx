import { Redirect, useLocalSearchParams } from 'expo-router';

import { PlayScreen } from '../../features/session';
import { useFlag } from '../../lib/flags/flags';

export { ErrorBoundary } from '../../lib/errors/error-boundary';

export default function PlayRoute() {
  const { sessionId, replay } = useLocalSearchParams<{ sessionId: string; replay?: string }>();
  return useFlag('globalDaily') ? (
    <PlayScreen sessionId={sessionId} replay={replay === '1'} />
  ) : (
    <Redirect href="/" />
  );
}

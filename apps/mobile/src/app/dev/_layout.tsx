import { Redirect, Slot } from 'expo-router';

import { env } from '../../lib/env';

export { ErrorBoundary } from '../../lib/errors/error-boundary';

export default function DevLayout() {
  return env.appEnv === 'production' ? <Redirect href="/" /> : <Slot />;
}

import { Stack } from 'expo-router/stack';

export { ErrorBoundary } from '../../lib/errors/error-boundary';

// The web build serves share pages, not the tabbed app, so it has no tab bar (ADR 0013).
export default function TabsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

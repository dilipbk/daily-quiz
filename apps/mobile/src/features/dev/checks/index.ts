import { Platform } from 'react-native';

import * as probes from './hermes-probes';
import { runChecks, type Check } from './run-checks';

// What the shared packages need from the JavaScript engine, run on the device (FND-05b).
const checks: readonly Check[] = Object.entries(probes).map(([name, run]) => ({
  id: name,
  label: name.replace(/^probe/, ''),
  platforms: ['ios', 'android', 'web'],
  run,
}));

export const runHermesChecks = () => runChecks(checks, Platform.OS as 'ios' | 'android' | 'web');
export type { CheckResult } from './run-checks';

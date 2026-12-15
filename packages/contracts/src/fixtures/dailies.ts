import type { DailySet } from '../areas/dailies.ts';
import { questionSetFixture } from './questions.ts';

// The content version is a random token, minted when the daily is published (ADR 0119).
export const globalSetParamsFixture = {
  date: '2026-11-21',
  contentVersion: 'k3Jq0ZyW8vT2nLx5RbA7cQ',
};

/** The Global Daily of 21 November 2026: the eight fixture questions under the spec's rules. */
export const globalDailySetFixture: DailySet = {
  ...questionSetFixture,
  ...globalSetParamsFixture,
};

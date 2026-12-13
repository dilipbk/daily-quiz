// What `GET /config` serves, as constants until a store holds them: BE-02's schema and CMS-02's
// editor (ADR 0088). Changing a value is a pull request, and its hash changes the version.
import type { Config } from '@repo/contracts';
import { DEFAULT_GAME_RULES } from '@repo/game-rules';
import { specMvpTunables, specScoringConfig, specTimingConfig } from '@repo/quiz-engine';

/** A config without what each answer adds: the version of these values, and the clock. */
export type ConfigValues = Omit<Config, 'version' | 'serverTime'>;

// `GameRules` holds its milestones as a read-only array, and the contract's type is a plain one.
const { streak } = DEFAULT_GAME_RULES;

export const defaultConfigValues: ConfigValues = {
  // The app is at 0.0.0, so this forces nobody to update.
  minAppVersion: { ios: '0.0.0', android: '0.0.0' },
  updateUrl: {},
  // Each feature adds its own (roadmap §7). `explore` is off until the app has the tab (ADR 0114).
  flags: { explore: false },
  // The packages' own defaults: the spec's values.
  tunables: {
    scoring: specScoringConfig,
    timing: specTimingConfig,
    questionTypes: specMvpTunables,
    gameRules: { ...DEFAULT_GAME_RULES, streak: { ...streak, milestones: [...streak.milestones] } },
  },
};

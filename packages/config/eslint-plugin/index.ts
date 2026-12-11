import type { ESLint } from 'eslint';

import i18nOnlyText from './i18n-only-text.ts';
import tokensOnlyStyles from './tokens-only-styles.ts';

/**
 * The workspace's own lint rules (ADR 0102). The root config registers this plugin as `repo`,
 * so the rules are `repo/tokens-only-styles` and `repo/i18n-only-text`.
 */
const plugin: ESLint.Plugin = {
  meta: { name: '@repo/config/eslint-plugin' },
  rules: {
    'i18n-only-text': i18nOnlyText,
    'tokens-only-styles': tokensOnlyStyles,
  },
};

export default plugin;

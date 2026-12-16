import type { ESLint } from 'eslint';

import i18nOnlyText from './i18n-only-text.ts';
import noMotionInStylesheet from './no-motion-in-stylesheet.ts';
import tokensOnlyStyles from './tokens-only-styles.ts';

/**
 * The workspace's own lint rules (ADR 0102). The root config registers this plugin as `repo`,
 * so a rule's name there is `repo/tokens-only-styles`.
 */
const plugin: ESLint.Plugin = {
  meta: { name: '@repo/config/eslint-plugin' },
  rules: {
    'i18n-only-text': i18nOnlyText,
    'no-motion-in-stylesheet': noMotionInStylesheet,
    'tokens-only-styles': tokensOnlyStyles,
  },
};

export default plugin;

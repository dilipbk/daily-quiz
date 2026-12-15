// Hermes has no Intl.Locale or Intl.PluralRules; ICU plurals need both (ADR 0044).
import '@formatjs/intl-locale/polyfill.js';
import '@formatjs/intl-pluralrules/polyfill.js';
import '@formatjs/intl-pluralrules/locale-data/en.js';

import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import ICU from 'i18next-icu';
import { initReactI18next } from 'react-i18next';

import { env } from '../env';
import { storage } from '../storage';
import en from './locales/en.json';
import { pseudoLocalize } from './pseudo';
import { resolveLanguage } from './resolve-language';

const currentLanguage = () =>
  resolveLanguage(
    getLocales().map((locale) => locale.languageTag),
    storage.getString('language') ?? env.locale,
  );

// Synchronous: the messages are bundled, so the first frame is already translated.
void i18n
  .use(ICU)
  .use(initReactI18next)
  .use({
    type: 'postProcessor',
    name: 'pseudo',
    process: (value: string) => (i18n.language === 'en-XA' ? pseudoLocalize(value) : value),
  })
  .init({
    lng: currentLanguage(),
    fallbackLng: 'en',
    resources: { en: { translation: en } },
    postProcess: ['pseudo'],
    initAsync: false,
    saveMissing: __DEV__,
    missingKeyHandler: (_languages, _namespace, key) => {
      console.warn(`i18n: no message for "${key}"`);
    },
  });

/** Call after the device's language or the stored override may have changed. */
export function syncLanguage() {
  const language = currentLanguage();
  if (language !== i18n.language) void i18n.changeLanguage(language);
}

export { i18n };

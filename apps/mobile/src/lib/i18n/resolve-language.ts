export const supportedLanguages = ['en', 'en-XA'] as const;
export type Language = (typeof supportedLanguages)[number];

const match = (tag: string | undefined): Language | undefined =>
  supportedLanguages.find((language) => language === tag) ??
  supportedLanguages.find((language) => language === tag?.split('-')[0]);

/** An override wins, then the device's first supported language, then English (L10N-03). */
export function resolveLanguage(deviceTags: readonly string[], override?: string): Language {
  for (const tag of [override, ...deviceTags]) {
    const language = match(tag);
    if (language) return language;
  }
  return 'en';
}

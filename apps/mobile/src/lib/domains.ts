import type { UnistylesThemes } from 'react-native-unistyles';

import type { IconName } from '../design-system/components/icon';

export type Category = keyof UnistylesThemes['light']['category'];

interface Domain {
  readonly category: Category;
  readonly icon: IconName;
}

/** The launch domains of spec §11.4 by slug: the paper and the mark each is drawn with. */
const domains = new Map<string, Domain>([
  ['science', { category: 'science', icon: 'flask' }],
  ['math-logic', { category: 'math', icon: 'sums' }],
  ['technology', { category: 'technology', icon: 'chip' }],
  ['food-cooking', { category: 'food', icon: 'pot' }],
  ['history', { category: 'history', icon: 'column' }],
  ['geography', { category: 'geography', icon: 'globe' }],
  ['arts-literature', { category: 'arts', icon: 'palette' }],
  ['words-language', { category: 'words', icon: 'letters' }],
  ['nature-animals', { category: 'nature', icon: 'leaf' }],
  ['sports', { category: 'sports', icon: 'ball' }],
  ['entertainment', { category: 'entertainment', icon: 'film' }],
]);

/** A domain newer than this build still gets a paper, a mark and a name. */
export function domainOf(slug: string) {
  const known = domains.get(slug);
  return {
    ...(known ?? { category: 'science', icon: 'letters' }),
    nameKey: `domains.${known ? slug : 'other'}`,
  } as const;
}

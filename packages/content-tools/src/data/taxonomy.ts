// The launch taxonomy: docs/content/taxonomy.md §2 (domains), §3 (topics) and §4 (tags).
// Source: this repository's taxonomy document (CT-01), checked 2026-11-23. The document is the
// authority; tests/node/taxonomy-doc.test.ts fails when this file and the tables disagree.
// Licence: the project's own, no third-party data.

export interface Topic {
  readonly id: string;
  readonly name: string;
}

export interface Domain {
  readonly id: string;
  readonly name: string;
  readonly topics: readonly Topic[];
}

export const taxonomy: { readonly domains: readonly Domain[]; readonly tags: readonly string[] } =
  Object.freeze({
    domains: Object.freeze([
      {
        id: 'science',
        name: 'Science',
        topics: [
          { id: 'physics', name: 'Physics' },
          { id: 'chemistry', name: 'Chemistry' },
          { id: 'space', name: 'Space' },
          { id: 'human-body', name: 'Human body and health' },
          { id: 'life-science', name: 'Life science' },
          { id: 'earth-science', name: 'Earth science' },
          { id: 'discoveries', name: 'Discoveries and scientists' },
        ],
      },
      {
        id: 'math-logic',
        name: 'Math & Logic',
        topics: [
          { id: 'numbers', name: 'Numbers and arithmetic' },
          { id: 'algebra', name: 'Algebra' },
          { id: 'geometry', name: 'Geometry' },
          { id: 'probability-statistics', name: 'Chance and data' },
          { id: 'logic-puzzles', name: 'Logic and puzzles' },
          { id: 'everyday-math', name: 'Everyday math' },
          { id: 'math-history', name: 'Mathematicians and famous problems' },
        ],
      },
      {
        id: 'technology',
        name: 'Technology',
        topics: [
          { id: 'computers-devices', name: 'Computers and devices' },
          { id: 'internet', name: 'Internet and web' },
          { id: 'programming', name: 'Programming' },
          { id: 'ai-data', name: 'AI and data' },
          { id: 'engineering', name: 'Engineering' },
          { id: 'inventions', name: 'Inventions' },
          { id: 'tech-industry', name: 'Companies and people' },
        ],
      },
      {
        id: 'food-cooking',
        name: 'Food & Cooking',
        topics: [
          { id: 'ingredients', name: 'Ingredients' },
          { id: 'techniques', name: 'Techniques and tools' },
          { id: 'food-science', name: 'Food science' },
          { id: 'world-cuisines', name: 'World cuisines' },
          { id: 'baking-sweets', name: 'Baking and sweets' },
          { id: 'drinks', name: 'Drinks' },
          { id: 'food-history', name: 'Food history and customs' },
        ],
      },
      {
        id: 'history',
        name: 'History',
        topics: [
          { id: 'ancient', name: 'Ancient world' },
          { id: 'medieval', name: 'Medieval world' },
          { id: 'early-modern', name: 'Early modern' },
          { id: 'nineteenth-century', name: 'The long nineteenth century' },
          { id: 'world-wars', name: 'The world wars' },
          { id: 'since-1945', name: 'Since 1945' },
          { id: 'across-eras', name: 'Across eras' },
        ],
      },
      {
        id: 'geography',
        name: 'Geography',
        topics: [
          { id: 'countries-capitals', name: 'Countries and capitals' },
          { id: 'physical', name: 'Physical geography' },
          { id: 'maps-borders', name: 'Maps and borders' },
          { id: 'cities-landmarks', name: 'Cities and landmarks' },
          { id: 'flags-symbols', name: 'Flags and symbols' },
          { id: 'people-places', name: 'People and places' },
        ],
      },
      {
        id: 'arts-literature',
        name: 'Arts & Literature',
        topics: [
          { id: 'literature', name: 'Literature' },
          { id: 'visual-art', name: 'Visual art' },
          { id: 'architecture-design', name: 'Architecture and design' },
          { id: 'classical-music', name: 'Classical music and opera' },
          { id: 'theater-dance', name: 'Theater and dance' },
          { id: 'mythology-folklore', name: 'Mythology and folklore' },
          { id: 'philosophy-beliefs', name: 'Philosophy and beliefs' },
        ],
      },
      {
        id: 'words-language',
        name: 'Words & Language',
        topics: [
          { id: 'vocabulary', name: 'Vocabulary' },
          { id: 'word-origins', name: 'Word origins' },
          { id: 'grammar-usage', name: 'Grammar and usage' },
          { id: 'spelling', name: 'Spelling' },
          { id: 'idioms-sayings', name: 'Idioms and sayings' },
          { id: 'world-languages', name: 'World languages' },
          { id: 'wordplay', name: 'Wordplay' },
        ],
      },
      {
        id: 'nature-animals',
        name: 'Nature & Animals',
        topics: [
          { id: 'mammals', name: 'Mammals' },
          { id: 'birds', name: 'Birds' },
          { id: 'fish-sea-life', name: 'Fish and sea life' },
          { id: 'reptiles-amphibians', name: 'Reptiles and amphibians' },
          { id: 'insects-bugs', name: 'Insects and other small creatures' },
          { id: 'plants-fungi', name: 'Plants and fungi' },
          { id: 'habitats-conservation', name: 'Habitats and conservation' },
          { id: 'prehistoric-life', name: 'Prehistoric life' },
        ],
      },
      {
        id: 'sports',
        name: 'Sports',
        topics: [
          { id: 'football', name: 'Football (soccer)' },
          { id: 'team-sports', name: 'Other team sports' },
          { id: 'racket-sports-golf', name: 'Racket sports and golf' },
          { id: 'olympics-athletics', name: 'Olympics and athletics' },
          { id: 'motorsport-cycling', name: 'Motorsport and cycling' },
          { id: 'combat-sports', name: 'Combat sports' },
          { id: 'winter-water-outdoor', name: 'Winter, water and outdoor sports' },
          { id: 'across-sports', name: 'Across sports' },
        ],
      },
      {
        id: 'entertainment',
        name: 'Entertainment',
        topics: [
          { id: 'film', name: 'Film' },
          { id: 'television', name: 'Television' },
          { id: 'popular-music', name: 'Popular music' },
          { id: 'animation-comics', name: 'Animation and comics' },
          { id: 'games', name: 'Games' },
          { id: 'awards-industry', name: 'Awards and the industry' },
        ],
      },
    ]),
    tags: Object.freeze([
      'space',
      'oceans',
      'climate',
      'inventions',
      'nobel-prize',
      'olympics',
      'world-cup',
      'ancient-egypt',
      'ancient-greece-rome',
      'renaissance',
      'world-war-ii',
      'festivals-holidays',
    ]),
  });

/** The domain with this id, or `undefined` for one the taxonomy doesn't know. */
export const domainById = (id: string): Domain | undefined =>
  taxonomy.domains.find((domain) => domain.id === id);

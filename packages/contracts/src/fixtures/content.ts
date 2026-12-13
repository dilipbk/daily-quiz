import type {
  CollectionPage,
  CollectionQuizPage,
  Domains,
  Quiz,
  QuizPage,
  Topic,
} from '../areas/content.ts';

/** The eleven launch domains of spec §11.4. Topics are CT-01's to settle; a few stand in here. */
export const domainsFixture: Domains = {
  domains: [
    {
      slug: 'science',
      name: 'Science',
      topics: [
        { slug: 'chemistry', name: 'Chemistry' },
        { slug: 'physics', name: 'Physics' },
        { slug: 'space', name: 'Space' },
      ],
    },
    {
      slug: 'math-logic',
      name: 'Math & Logic',
      topics: [{ slug: 'algebra', name: 'Algebra' }],
    },
    {
      slug: 'technology',
      name: 'Technology',
      topics: [{ slug: 'programming', name: 'Programming' }],
    },
    { slug: 'food-cooking', name: 'Food & Cooking', topics: [] },
    {
      slug: 'history',
      name: 'History',
      topics: [{ slug: 'twentieth-century', name: '20th century' }],
    },
    { slug: 'geography', name: 'Geography', topics: [{ slug: 'oceans', name: 'Oceans' }] },
    { slug: 'arts-literature', name: 'Arts & Literature', topics: [] },
    { slug: 'words-language', name: 'Words & Language', topics: [] },
    { slug: 'nature-animals', name: 'Nature & Animals', topics: [] },
    { slug: 'sports', name: 'Sports', topics: [] },
    { slug: 'entertainment', name: 'Entertainment', topics: [] },
  ],
};

export const quizFixture: Quiz = {
  id: 'quiz-periodic-table',
  version: 4,
  title: 'The periodic table in ten questions',
  description: 'Symbols, groups and the stories behind a few odd names.',
  cover: {
    assetId: 'cover-periodic-table',
    kind: 'image',
    width: 1600,
    height: 900,
    placeholder: { kind: 'thumbhash', hash: '2PcJDYCniHeAeHh/d4h4d3iAeQ' },
    sources: [
      {
        url: 'https://media.example.org/covers/cover-periodic-table/800.avif',
        format: 'avif',
        width: 800,
        bytes: 41_250,
      },
      {
        url: 'https://media.example.org/covers/cover-periodic-table/800.webp',
        format: 'webp',
        width: 800,
        bytes: 58_904,
      },
    ],
  },
  domain: 'science',
  topic: 'chemistry',
  locale: 'en',
  questionCount: 10,
  estimatedSeconds: 180,
  difficulty: 'medium',
  questionTypes: ['single_choice', 'type_answer'],
  regionTags: [],
};

const quickQuiz: Quiz = {
  id: 'quiz-oceans-quick',
  version: 1,
  title: 'Five oceans, five questions',
  description: null,
  cover: null,
  domain: 'geography',
  topic: 'oceans',
  locale: 'en',
  questionCount: 5,
  estimatedSeconds: 90,
  difficulty: 'easy',
  questionTypes: ['single_choice', 'true_false'],
  regionTags: ['GB'],
};

/** Two questions, for a session's fixture to play: a quiz and its session must agree. */
export const warmUpQuizFixture: Quiz = {
  id: 'quiz-science-warm-up',
  version: 2,
  title: 'A science warm-up',
  description: 'Two quick ones to get going.',
  cover: null,
  domain: 'science',
  topic: null,
  locale: 'en',
  questionCount: 2,
  estimatedSeconds: 40,
  difficulty: 'medium',
  questionTypes: ['true_false', 'single_choice'],
  regionTags: [],
};

/** The parsed form of `?domain=science&limit=20`. */
export const quizzesQueryFixture = { domain: 'science', limit: 20 };

export const quizParamsFixture = { quizId: quizFixture.id };

/** A first page, with more to come. */
export const quizPageFixture: QuizPage = {
  items: [quizFixture, quickQuiz],
  nextCursor: 'b2Zmc2V0LXF1aXotb2NlYW5zLXF1aWNr',
};

/** The last page. */
export const lastQuizPageFixture: QuizPage = {
  items: [warmUpQuizFixture, quickQuiz],
  nextCursor: null,
};

/** A filter that matches nothing. */
export const emptyQuizPageFixture: QuizPage = { items: [], nextCursor: null };

export const topicFixture: Topic = {
  slug: 'chemistry',
  name: 'Chemistry',
  domain: { slug: 'science', name: 'Science' },
};

export const collectionPageFixture: CollectionPage = {
  items: [{ slug: 'starter-quizzes', title: 'Starter quizzes', description: null }],
  nextCursor: null,
};

export const collectionQuizPageFixture: CollectionQuizPage = {
  collection: {
    slug: 'starter-quizzes',
    title: 'Starter quizzes',
    description: 'Quizzes to begin with.',
  },
  items: [warmUpQuizFixture],
  nextCursor: null,
};

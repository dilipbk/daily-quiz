import { createHash } from 'node:crypto';
import { mvpRegistry, standardLimitMs } from '@repo/quiz-engine';
import type { TimingConfig } from '@repo/quiz-engine';
import { taxonomy } from '@repo/content-tools';
import type { Difficulty } from '@repo/content-tools';
import type {
  Collection,
  CollectionPage,
  CollectionQuizPage,
  Domains,
  Quiz,
  QuizPage,
  Topic,
} from '@repo/contracts';
import { idSchema } from '@repo/contracts';
import * as z from 'zod';
import type { Db } from '../db/client.ts';
import { ApiError } from '../http/problem.ts';
import * as queries from './queries.ts';
import type { StoredCollection, StoredQuiz } from './service.ts';

// The catalogue's rules (ADR 0114): what a quiz's card holds, how a list is walked, and the tag
// an answer is revalidated with.

/** Easiest first: a quiz's difficulty is the mean of its questions' places here. */
export const difficulties = ['easy', 'medium', 'hard'] as const satisfies readonly Difficulty[];

/** What a quiz's card is computed from: one entry for each question, in play order. */
export interface CardQuestion {
  readonly type: string;
  readonly hasMediaOrMath: boolean;
  readonly difficulty: Difficulty;
  readonly regionTags: readonly string[];
}

/** What a list shows of a quiz beyond its file. Computed once, when the quiz is published. */
export interface QuizCard {
  readonly questionCount: number;
  readonly estimatedSeconds: number;
  readonly difficulty: Difficulty;
  readonly questionTypes: readonly string[];
  readonly regionTags: readonly string[];
}

export function cardOf(questions: readonly CardQuestion[], timing: TimingConfig): QuizCard {
  const limitMs = (question: CardQuestion): number => {
    const timeClass = mvpRegistry.get(question.type)?.timeClass;
    if (timeClass === undefined) throw new Error(`No question type "${question.type}".`);
    return standardLimitMs(timeClass, question.hasMediaOrMath, timing);
  };
  const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
  // Math.round sends a half up, to the harder.
  const mean =
    sum(questions.map(({ difficulty }) => difficulties.indexOf(difficulty))) / questions.length;
  return {
    questionCount: questions.length,
    estimatedSeconds: Math.round(sum(questions.map(limitMs)) / 1000),
    difficulty: difficulties[Math.round(mean)] ?? 'medium',
    questionTypes: [...new Set(questions.map(({ type }) => type))],
    regionTags: [...new Set(questions.flatMap(({ regionTags }) => regionTags))].sort(),
  };
}

/** Where the next page starts, as text only the server reads. */
export const encodeCursor = (value: unknown): string =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

/** The place a cursor names, or nothing for no cursor. One of any other shape is refused. */
export function decodeCursor<Shape extends z.ZodType>(
  shape: Shape,
  cursor: string | undefined,
): z.output<Shape> | undefined {
  if (cursor === undefined) return undefined;
  try {
    return shape.parse(JSON.parse(Buffer.from(cursor, 'base64url').toString()));
  } catch {
    throw new ApiError('invalid_request');
  }
}

/** The entity tag of a body: equal bodies, equal tags (ADR 0114). */
export const tagOf = (body: unknown): string =>
  createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 32);

// The reads. A publication was validated before it was stored, so none is parsed again; each
// answer is built from the fields named here, so nothing else a publication holds can leave.

const DEFAULT_LIMIT = 20;

interface PageQuery {
  readonly cursor?: string | undefined;
  readonly limit?: number | undefined;
}

/** The taxonomy is code (ADR 0108), so the domains are the same until the next deploy. */
export const domains: Domains = {
  domains: taxonomy.domains.map(({ id, name, topics }) => ({
    slug: id,
    name,
    topics: topics.map((topic) => ({ slug: topic.id, name: topic.name })),
  })),
};

export function topic(slug: string): Topic | undefined {
  for (const domain of domains.domains) {
    const found = domain.topics.find((held) => held.slug === slug);
    if (found !== undefined) return { ...found, domain: { slug: domain.slug, name: domain.name } };
  }
  return undefined;
}

const toQuiz = ({ card, ...quiz }: StoredQuiz): Quiz => ({
  id: quiz.id,
  version: quiz.version,
  title: quiz.title,
  description: quiz.description ?? null,
  // No file format carries a cover yet.
  cover: null,
  domain: quiz.domain,
  topic: quiz.topic ?? null,
  locale: quiz.locale,
  questionCount: card.questionCount,
  estimatedSeconds: card.estimatedSeconds,
  difficulty: card.difficulty,
  questionTypes: [...card.questionTypes],
  regionTags: [...card.regionTags],
});

const toCollection = (collection: StoredCollection): Collection => ({
  slug: collection.slug,
  title: collection.title,
  description: collection.description ?? null,
});

/**
 * The item's creation time in microseconds since 1970, and its id: both immutable. Digits, so
 * no cursor can name an instant Postgres refuses.
 */
const ITEM_CURSOR = z.tuple([z.string().regex(/^\d{1,16}$/), idSchema]);

async function itemPage<Item>(
  db: Db,
  kind: 'quiz' | 'collection',
  { cursor, limit = DEFAULT_LIMIT, ...filter }: PageQuery & queries.LiveFilter,
  toItem: (published: unknown) => Item,
): Promise<{ items: Item[]; nextCursor: string | null }> {
  const after = decodeCursor(ITEM_CURSOR, cursor);
  const rows = await queries.livePage(db, kind, { ...filter, after }, limit + 1);
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map((row) => toItem(row.published)),
    nextCursor:
      rows.length > limit && last !== undefined ? encodeCursor([last.created_at, last.id]) : null,
  };
}

export const quizPage = (
  db: Db,
  query: PageQuery & { domain?: string | undefined; topic?: string | undefined },
): Promise<QuizPage> =>
  (query.topic !== undefined && topic(query.topic) === undefined) ||
  (query.domain !== undefined && !domains.domains.some(({ slug }) => slug === query.domain))
    ? Promise.resolve({ items: [], nextCursor: null })
    : itemPage(db, 'quiz', query, (held) => toQuiz(held as StoredQuiz));

export const collectionPage = (db: Db, query: PageQuery): Promise<CollectionPage> =>
  itemPage(db, 'collection', query, (held) => toCollection(held as StoredCollection));

/** The quiz as it is live, or nothing when it or one of its questions is retired. */
export async function quiz(db: Db, id: string): Promise<Quiz | undefined> {
  const [row] = await queries.livePage(db, 'quiz', { id }, 1);
  return row && toQuiz(row.published as StoredQuiz);
}

/** The collection's version the walk began on, and the place of the last quiz it gave. */
const COLLECTION_CURSOR = z.tuple([z.int().min(1).max(2_147_483_647), z.int().min(1)]);

export async function collectionQuizPage(
  db: Db,
  slug: string,
  { cursor, limit = DEFAULT_LIMIT }: PageQuery,
): Promise<CollectionQuizPage | undefined> {
  const [version, after = 0] = decodeCursor(COLLECTION_CURSOR, cursor) ?? [];
  const rows = await queries.collectionQuizzes(db, slug, { version, after }, limit + 1);
  const [first] = rows;
  if (first === undefined) return undefined;
  const page = rows.slice(0, limit).filter((row) => row.quiz !== null);
  const last = page.at(-1);
  return {
    collection: toCollection(first.collection as StoredCollection),
    items: page.map((row) => toQuiz(row.quiz as StoredQuiz)),
    nextCursor:
      rows.length > limit && last !== undefined
        ? encodeCursor([first.version, last.ordinal])
        : null,
  };
}

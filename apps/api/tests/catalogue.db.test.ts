import {
  collectionPageSchema,
  collectionQuizPageSchema,
  domainsSchema,
  quizPageSchema,
  quizSchema,
  topicSchema,
} from '@repo/contracts';
import type { CollectionQuizPage, QuizPage } from '@repo/contracts';
import { parseLocalDate } from '@repo/game-rules';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import {
  liveQuizSet,
  memoryMediaStore,
  publishCollection,
  publishQuestion,
  publishQuiz,
  retireItem,
} from '../src/content/index.ts';
import { createDb } from '../src/db/client.ts';
import { createAuth } from '../src/identity/index.ts';
import { silentLogger } from '../src/observability/log.ts';
import { useTestDatabase } from './db/harness.ts';
import { NOW } from './support.ts';

// BE-13, ADR 0114: the catalogue through the real app. Each scenario keeps to a topic or a
// collection of its own, so what one publishes is not in another's list.
const db = useTestDatabase();
const today = parseLocalDate('2026-12-13');
const reviewer = 'example-reviewer';
const admin = () => createDb(db.staffPool);
const deps = () => ({
  db: admin(),
  media: memoryMediaStore(),
  mediaBaseUrl: 'https://media.example.com',
});

const paragraph = (text: string) => ({ type: 'paragraph', children: [{ type: 'text', text }] });

async function addVersion(kind: string, id: string, version: number, file: unknown, at?: string) {
  await db.pool.query(
    `INSERT INTO content_items (kind, id, created_at) VALUES ($1, $2, coalesce($3, now()))
       ON CONFLICT DO NOTHING`,
    [kind, id, at ?? null],
  );
  await db.pool.query(
    `INSERT INTO content_versions (kind, id, version, file, file_hash)
       VALUES ($1, $2, $3, $4::text::jsonb, md5($4::text))`,
    [kind, id, version, JSON.stringify(file)],
  );
}

/** A true-or-false question, published. */
async function question(id: string, parts: Record<string, unknown> = {}, version = 1) {
  await addVersion('question', id, version, {
    id,
    locale: 'en',
    domain: 'science',
    difficulty: 'medium',
    drafter: { person: 'example-drafter' },
    factCheck: { checker: { person: 'example-checker' } },
    prompt: [paragraph('Is it so?')],
    question: { type: 'true_false', payload: {}, key: { value: true } },
    explanation: [paragraph('It is.')],
    sources: [{ title: 'A source', url: 'https://example.com/a' }],
    ...parts,
  });
  await publishQuestion(deps(), { id, version, reviewer, today });
}

interface QuizParts {
  readonly topic: string;
  readonly questions?: readonly string[];
  readonly title?: string;
  readonly version?: number;
  /** When the item was first imported: what a list is ordered by. */
  readonly at?: string;
}

/** A quiz of the questions named, published. */
async function quiz(id: string, parts: QuizParts) {
  const { topic, questions = ['q-plain'], title = `Quiz ${id}`, version = 1, at } = parts;
  await addVersion(
    'quiz',
    id,
    version,
    {
      id,
      locale: 'en',
      title,
      domain: 'science',
      topic,
      drafter: { person: 'example-drafter' },
      questions,
    },
    at,
  );
  await publishQuiz(deps(), { id, version, reviewer, today });
}

async function collection(slug: string, quizzes: readonly string[], version = 1) {
  await addVersion('collection', slug, version, { slug, title: `Collection ${slug}`, quizzes });
  await publishCollection(deps(), { id: slug, version, reviewer, today });
}

const retire = (kind: 'question' | 'quiz' | 'collection', id: string) =>
  retireItem(admin(), kind, id, 'example-admin');

function api() {
  const drizzle = createDb(db.pool);
  const app = createApp({
    commit: 'abc1234',
    now: () => NOW,
    identity: {
      db: drizzle,
      auth: createAuth({ db: drizzle, secret: 'a'.repeat(43), logger: silentLogger }),
      ready: () => true,
    },
  });
  return (path: string, headers: Record<string, string> = {}) =>
    Promise.resolve(app.request(path, { headers }));
}

const day = (n: number) => `2026-11-${String(n).padStart(2, '0')}T12:00:00Z`;

/** Every page of a list from `path`, `limit` at a time, with `between` run after the first. */
async function walk(path: string, limit: number, between?: () => Promise<void>) {
  const get = api();
  const ids: string[] = [];
  const pages: QuizPage[] = [];
  let cursor: string | null = null;
  do {
    const sep = path.includes('?') ? '&' : '?';
    const url = `${path}${sep}limit=${String(limit)}${cursor === null ? '' : `&cursor=${cursor}`}`;
    const response = await get(url);
    expect(response.status, url).toBe(200);
    const page = quizPageSchema.parse(await response.json());
    if (pages.length === 0) await between?.();
    pages.push(page);
    ids.push(...page.items.map((item) => item.id));
    cursor = page.nextCursor;
  } while (cursor !== null);
  return { ids, pages, items: pages.flatMap((page) => page.items) };
}

beforeAll(async () => {
  await db.staffPool.query(
    `INSERT INTO staff (handle, role) VALUES ('example-reviewer', 'reviewer'), ('example-admin', 'admin')`,
  );
  await question('q-plain');
});

describe('EXP-02: domain to topic to quiz list', () => {
  it('GET /domains answers the eleven launch domains with their topics', async () => {
    const response = await api()('/domains');
    expect(response.status).toBe(200);
    const { domains } = domainsSchema.parse(await response.json());
    expect(domains).toHaveLength(11);
    expect(domains[0]).toMatchObject({ slug: 'science', name: 'Science' });
    expect(domains[0]?.topics).toContainEqual({ slug: 'chemistry', name: 'Chemistry' });
  });

  it('GET /topics/:topicSlug names the topic and its domain; an unknown one is 404', async () => {
    const get = api();
    const response = await get('/topics/chemistry');
    expect(topicSchema.parse(await response.json())).toEqual({
      slug: 'chemistry',
      name: 'Chemistry',
      domain: { slug: 'science', name: 'Science' },
    });
    expect((await get('/topics/alchemy')).status).toBe(404);
  });

  it("GET /quizzes?topic= lists the topic's quizzes, each with the card it was published with", async () => {
    await question('q-typed-hard', {
      difficulty: 'hard',
      regionTags: ['NO', 'GB'],
      question: {
        type: 'type_answer',
        payload: { format: 'text' },
        key: { accepted: ['Oslo'], maxTypos: 0 },
      },
    });
    await question('q-easy', { difficulty: 'easy', regionTags: ['GB'] });
    await quiz('chem-one', {
      topic: 'chemistry',
      title: 'Chemistry, once',
      questions: ['q-plain', 'q-typed-hard', 'q-easy'],
    });
    await quiz('physics-one', { topic: 'physics' });

    const get = api();
    const page = quizPageSchema.parse(await (await get('/quizzes?topic=chemistry')).json());
    expect(page).toEqual({
      items: [
        {
          id: 'chem-one',
          version: 1,
          title: 'Chemistry, once',
          description: null,
          cover: null,
          domain: 'science',
          topic: 'chemistry',
          locale: 'en',
          questionCount: 3,
          // 20 s, 30 s and 20 s: the Standard limits of spec §10.3.
          estimatedSeconds: 70,
          // medium, hard, easy.
          difficulty: 'medium',
          questionTypes: ['true_false', 'type_answer'],
          regionTags: ['GB', 'NO'],
        },
      ],
      nextCursor: null,
    });

    const inDomain = quizPageSchema.parse(await (await get('/quizzes?domain=science')).json());
    expect(inDomain.items.map(({ id }) => id)).toEqual(
      expect.arrayContaining(['chem-one', 'physics-one']),
    );
    const elsewhere = await get('/quizzes?domain=history');
    expect(await elsewhere.json()).toEqual({ items: [], nextCursor: null });
    expect(elsewhere.headers.get('etag')).toMatch(/^W\/"[0-9a-f]{32}"$/);
  });

  it('GET /quizzes/:quizId answers the same card and nothing of its questions', async () => {
    const get = api();
    const response = await get('/quizzes/chem-one');
    const text = await response.text();
    expect(quizSchema.parse(JSON.parse(text))).toMatchObject({ id: 'chem-one', questionCount: 3 });
    for (const held of ['questionRefs', 'q-typed-hard', 'Oslo', 'drafter', 'card']) {
      expect(text).not.toContain(held);
    }
    expect((await get('/quizzes/no-such-quiz')).status).toBe(404);
  });
});

describe('spec §19.2: ETags', () => {
  it('an answer revalidates with its tag, and a publish changes a list’s', async () => {
    const get = api();
    for (const path of [
      '/domains',
      '/topics/physics',
      '/quizzes?topic=physics',
      '/quizzes/physics-one',
    ]) {
      const first = await get(path);
      const etag = first.headers.get('etag') ?? '';
      expect(first.headers.get('cache-control'), path).toBe('no-cache');
      expect((await get(path, { 'If-None-Match': etag })).status, path).toBe(304);
    }
    const before = (await get('/quizzes?topic=physics')).headers.get('etag') ?? '';
    await quiz('physics-two', { topic: 'physics' });
    expect((await get('/quizzes?topic=physics', { 'If-None-Match': before })).status).toBe(200);
  });
});

describe('EXP-05: cursor pagination', () => {
  beforeAll(async () => {
    // Two share an instant, as the items of one import do.
    await quiz('space-a', { topic: 'space', at: day(1) });
    await quiz('space-b', { topic: 'space', at: day(2) });
    await quiz('space-c', { topic: 'space', at: day(2) });
    await quiz('space-d', { topic: 'space', at: day(3) });
    await quiz('space-e', { topic: 'space', at: day(4) });
  });

  it('walks newest first, then by id, a page at a time, and ends with no cursor', async () => {
    const { ids, pages } = await walk('/quizzes?topic=space', 2);
    expect(ids).toEqual(['space-e', 'space-d', 'space-c', 'space-b', 'space-a']);
    expect(pages.map((page) => page.items.length)).toEqual([2, 2, 1]);
  });

  it('a page that ends on the last quiz has no next cursor', async () => {
    const { pages } = await walk('/quizzes?topic=space', 5);
    expect(pages).toHaveLength(1);
  });

  it('a cursor the server did not make is refused', async () => {
    const get = api();
    const forged = ['[1,2]', '["x","y"]', '["1","a\\u0000"]', '["99999999999999999","a"]'];
    for (const cursor of [
      'b2Zmc2V0',
      ...forged.map((text) => Buffer.from(text).toString('base64url')),
    ]) {
      const response = await get(`/quizzes?cursor=${cursor}`);
      expect(response.status, cursor).toBe(400);
      expect(((await response.json()) as { code: string }).code).toBe('invalid_request');
    }
    // A collection version above int4 would reach Postgres and fail there.
    const version = Buffer.from('[3000000000,1]').toString('base64url');
    const response = await get(`/collections/ordered?cursor=${version}`);
    expect(response.status).toBe(400);
    expect(((await response.json()) as { code: string }).code).toBe('invalid_request');
  });
});

describe('done-when: a cursor stays stable while content is published', () => {
  it('the quiz list: no quiz twice, every quiz live throughout once, new versions shown', async () => {
    const topic = 'earth-science';
    for (const n of [1, 2, 3, 4, 5, 6]) await quiz(`earth-${String(n)}`, { topic, at: day(n) });
    // Imported before the walk, published during it: it sorts after the first page.
    await addVersion(
      'quiz',
      'earth-late',
      1,
      {
        id: 'earth-late',
        locale: 'en',
        title: 'Late',
        domain: 'science',
        topic,
        drafter: { person: 'example-drafter' },
        questions: ['q-plain'],
      },
      '2026-11-03T18:00:00Z',
    );
    await question('q-earth-doomed');
    await quiz('earth-doomed', { topic, questions: ['q-plain', 'q-earth-doomed'], at: day(7) });

    const { ids, items } = await walk(`/quizzes?topic=${topic}`, 2, async () => {
      // The first page held earth-doomed and earth-6.
      await quiz('earth-new', { topic }); // newer than everything: before the cursor
      await quiz('earth-6', { topic, version: 2, title: 'Seen, then published again' });
      await quiz('earth-2', { topic, version: 2, title: 'Published again before it was seen' });
      await publishQuiz(deps(), { id: 'earth-late', version: 1, reviewer, today });
      await retire('quiz', 'earth-4');
      await retire('question', 'q-earth-doomed');
    });

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      'earth-doomed',
      'earth-6',
      'earth-5',
      'earth-late',
      'earth-3',
      'earth-2',
      'earth-1',
    ]);
    expect(items.find(({ id }) => id === 'earth-2')).toMatchObject({
      version: 2,
      title: 'Published again before it was seen',
    });
    // A new walk starts from what is live now.
    expect((await walk(`/quizzes?topic=${topic}`, 50)).ids).toEqual([
      'earth-new',
      'earth-6',
      'earth-5',
      'earth-late',
      'earth-3',
      'earth-2',
      'earth-1',
    ]);
  });

  it("a collection's quizzes: a walk stays on the version it began on", async () => {
    const topic = 'discoveries';
    const names = ['disc-a', 'disc-b', 'disc-c', 'disc-d', 'disc-e'];
    for (const id of names) await quiz(id, { topic });
    await collection('walked', names);

    const { ids } = await walk('/collections/walked', 2, async () => {
      await collection('walked', [...names].reverse(), 2);
      await quiz('disc-d', { topic, version: 2, title: 'Published again' });
    });
    expect(ids).toEqual(names);
    expect((await walk('/collections/walked', 2)).ids).toEqual([...names].reverse());
  });

  it('the collection list keeps its order while collections are published', async () => {
    await collection('list-a', ['disc-a']);
    await collection('list-b', ['disc-a']);
    const get = api();
    const first = collectionPageSchema.parse(await (await get('/collections?limit=1')).json());
    expect(first.items.map(({ slug }) => slug)).toEqual(['list-b']);
    await collection('published-mid-walk', ['disc-a']);
    await collection('list-a', ['disc-b'], 2);
    const rest = collectionPageSchema.parse(
      await (await get(`/collections?limit=50&cursor=${first.nextCursor ?? ''}`)).json(),
    );
    expect(rest.items.map(({ slug }) => slug)).toEqual(['list-a', 'walked']);
  });
});

describe('ADR 0114: a quiz is served only while none of its questions is retired', () => {
  /** The questions a new session of the quiz plays, in order. */
  const playedBy = async (id: string) =>
    (await liveQuizSet(createDb(db.pool), id))?.set.questions.map((question) => question.id);

  it('leaves the list, the detail and a collection, and returns without the question', async () => {
    const topic = 'human-body';
    await question('q-body-wrong');
    await quiz('body', { topic, questions: ['q-plain', 'q-body-wrong'] });
    await quiz('body-other', { topic });
    await collection('bodies', ['body', 'body-other']);
    const get = api();
    const shown = async () => ({
      list: (await walk(`/quizzes?topic=${topic}`, 50)).ids,
      detail: (await get('/quizzes/body')).status,
      collection: (await walk('/collections/bodies', 50)).ids,
      questions: await playedBy('body'),
    });
    expect(await shown()).toEqual({
      list: ['body-other', 'body'],
      detail: 200,
      collection: ['body', 'body-other'],
      questions: ['q-plain', 'q-body-wrong'],
    });

    await retire('question', 'q-body-wrong');
    expect(await shown()).toEqual({
      list: ['body-other'],
      detail: 404,
      collection: ['body-other'],
      questions: undefined,
    });

    await quiz('body', { topic, questions: ['q-plain'], version: 2 });
    expect(await shown()).toMatchObject({
      list: ['body-other', 'body'],
      detail: 200,
      questions: ['q-plain'],
    });
  });

  it('a corrected question leaves its quiz listed, to be served at its live version', async () => {
    await question('q-corrected');
    await quiz('life', { topic: 'life-science', questions: ['q-corrected'] });
    await question('q-corrected', { prompt: [paragraph('Is it really so?')] }, 2);

    expect((await walk('/quizzes?topic=life-science', 50)).items).toMatchObject([
      { id: 'life', version: 1 },
    ]);
    const played = await liveQuizSet(createDb(db.pool), 'life');
    expect(played?.set.questions).toMatchObject([{ id: 'q-corrected', version: 2 }]);
  });
});

describe('ADR 0114: collections', () => {
  it('GET /collections lists the live ones, newest first, without a retired one', async () => {
    await collection('to-retire', ['physics-one']);
    await collection('kept', ['physics-one']);
    await retire('collection', 'to-retire');

    const page = collectionPageSchema.parse(await (await api()('/collections')).json());
    const slugs = page.items.map(({ slug }) => slug);
    expect(slugs[0]).toBe('kept');
    expect(slugs).not.toContain('to-retire');
    expect(page.items[0]).toEqual({ slug: 'kept', title: 'Collection kept', description: null });
  });

  it('GET /collections/:slug answers the collection and its quizzes in its own order', async () => {
    await collection('ordered', ['physics-one', 'chem-one', 'physics-two']);
    const get = api();
    const response = await get('/collections/ordered');
    const page: CollectionQuizPage = collectionQuizPageSchema.parse(await response.json());
    expect(page.collection).toEqual({
      slug: 'ordered',
      title: 'Collection ordered',
      description: null,
    });
    expect(page.items.map(({ id }) => id)).toEqual(['physics-one', 'chem-one', 'physics-two']);
    expect(page.nextCursor).toBeNull();
    const etag = response.headers.get('etag') ?? '';
    expect((await get('/collections/ordered', { 'If-None-Match': etag })).status).toBe(304);
  });

  it('a collection whose quizzes are all retired is an empty page, not a missing one', async () => {
    await quiz('lonely', { topic: 'physics' });
    await collection('emptied', ['lonely']);
    await retire('quiz', 'lonely');
    const response = await api()('/collections/emptied');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ items: [], nextCursor: null });
  });

  it('a retired quiz in the middle leaves full pages and the right end', async () => {
    const names = ['mid-a', 'mid-b', 'mid-c', 'mid-d'];
    for (const id of names) await quiz(id, { topic: 'physics' });
    await collection('holed', names);
    await retire('quiz', 'mid-b');

    // Exactly three are left: one page of three, with no next cursor.
    const { pages } = await walk('/collections/holed', 3);
    expect(pages.map((page) => page.items.map(({ id }) => id))).toEqual([
      ['mid-a', 'mid-c', 'mid-d'],
    ]);
    expect((await walk('/collections/holed', 2)).ids).toEqual(['mid-a', 'mid-c', 'mid-d']);
  });

  it('a retired collection and an unknown one are 404, with a cursor or without', async () => {
    const get = api();
    const cursor = Buffer.from('[1,1]').toString('base64url');
    expect((await get('/collections/to-retire')).status).toBe(404);
    expect((await get(`/collections/to-retire?cursor=${cursor}`)).status).toBe(404);
    expect((await get('/collections/no-such-collection')).status).toBe(404);
    expect((await get('/collections/ordered?cursor=b2Zmc2V0')).status).toBe(400);
  });
});

import { fileURLToPath } from 'node:url';
import { loadContentFolder } from '@repo/content-tools/node';
import {
  dailySetSchema,
  imageAssetSchema,
  sessionQuestionSchema,
  unrenderedBlocks,
} from '@repo/contracts';
import { specMvpTunables, specScoringConfig } from '@repo/quiz-engine';
import { parseLocalDate } from '@repo/game-rules';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  ContentRefusal,
  importBank,
  publishCollection,
  dailyBody,
  liveDaily,
  liveQuestion,
  liveQuiz,
  memoryMediaStore,
  publishDaily,
  publishQuestion,
  publishQuiz,
  publishedQuestion,
  publishedQuiz,
  retireItem,
} from '../src/content/index.ts';
import { createDb } from '../src/db/client.ts';
import { picture } from './content-fixtures.ts';
import { expectAtMostQueries, inParallel, useTestDatabase } from './db/harness.ts';

// BE-04: a publication is a version as rendered and approved, and it never changes (spec §11.2).
const db = useTestDatabase();
const today = parseLocalDate('2026-12-13');
const media = memoryMediaStore();
// Publishing is the admin role's (ADR 0111).
const deps = () => ({
  db: createDb(db.staffPool),
  media,
  mediaBaseUrl: 'https://media.example.com',
});
const reviewer = 'example-reviewer';
const quizQuestions = [
  'example-red-planet',
  'example-home-galaxy',
  'example-blood-color-in-veins',
  'example-main-gas-in-air',
  'example-molten-rock-below-ground',
  'example-how-plants-make-sugar',
  'example-temperature-base-unit',
  'example-outer-planets-order',
];

const paragraph = (text: string) => ({ type: 'paragraph', children: [{ type: 'text', text }] });

/** A question file as the import stores it, put in the store past the import. */
async function store(id: string, parts: Record<string, unknown> = {}, version = 1): Promise<void> {
  const file = {
    id,
    locale: 'en',
    domain: 'science',
    drafter: { person: 'example-drafter' },
    factCheck: { checker: { person: 'example-checker' } },
    prompt: [paragraph('Is it so?')],
    question: { type: 'true_false', payload: {}, key: { value: true } },
    explanation: [paragraph('It is.')],
    sources: [{ title: 'A source', url: 'https://example.com/a' }],
    ...parts,
  };
  await db.pool.query(
    `INSERT INTO content_items (kind, id) VALUES ('question', $1) ON CONFLICT DO NOTHING`,
    [id],
  );
  await db.pool.query(
    `INSERT INTO content_versions (kind, id, version, file, file_hash) VALUES ('question', $1, $2, $3::text::jsonb, md5($3::text))`,
    [id, version, JSON.stringify(file)],
  );
}

const imageChoice = (assetIds: string[]) => ({
  question: {
    type: 'image_choice',
    payload: {
      options: assetIds.map((assetId, i) => ({
        id: String(i),
        image: { type: 'image', assetId, alt: `Picture ${String(i)}` },
      })),
    },
    key: { correctOptionId: '0' },
  },
});

const rows = async (table: string): Promise<number> =>
  (await db.pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0]?.n ?? 0;

const bankAt = () => loadContentFolder(fileURLToPath(new URL('../../../content', import.meta.url)));

beforeAll(async () => {
  await db.staffPool.query(
    `INSERT INTO staff (handle, role) VALUES ('example-reviewer', 'reviewer'), ('someone-else', 'reviewer')`,
  );
  await importBank(createDb(db.pool), await bankAt(), today);
});

describe('spec §11.2: publishing a version never changes a session already played', () => {
  it('keeps version 1 as published through a new version, its publication and a retirement', async () => {
    const id = 'example-red-planet';
    const first = (await publishQuestion(deps(), { id, version: 1, reviewer, today })).stored;
    expect(
      sessionQuestionSchema.parse({ ...first, difficultyMultiplier: 1, standardLimitMs: 20_000 }),
    ).toMatchObject({ id, version: 1 });
    const played = JSON.stringify(await publishedQuestion(deps().db, id, 1));

    const bank = await bankAt();
    const changed = bank.files.map((file) =>
      file.path.endsWith(`${id}.yaml`)
        ? { ...file, text: file.text.replace('often called', 'sometimes called') }
        : file,
    );
    await importBank(createDb(db.pool), { ...bank, files: changed }, today);
    expect(JSON.stringify(await publishedQuestion(deps().db, id, 1))).toBe(played);

    await publishQuestion(deps(), { id, version: 2, reviewer, today });
    expect(JSON.stringify(await publishedQuestion(deps().db, id, 1))).toBe(played);
    expect(await liveQuestion(deps().db, id)).toMatchObject({ version: 2 });

    await store('retired-one');
    await publishQuestion(deps(), { id: 'retired-one', version: 1, reviewer, today });
    await retireItem(deps().db, 'question', 'retired-one', 'example-reviewer');
    expect(await liveQuestion(deps().db, 'retired-one')).toBeUndefined();
    expect(await publishedQuestion(deps().db, 'retired-one', 1)).toMatchObject({ version: 1 });
  });

  it('keeps a publication from being changed or removed by the application', async () => {
    for (const statement of [
      "UPDATE content_publications SET published = '{}'",
      'DELETE FROM content_publications',
      "UPDATE media_assets SET asset = '{}'",
      'DELETE FROM media_assets',
    ]) {
      await expect(db.pool.query(statement)).rejects.toMatchObject({ code: '42501' });
    }
  });

  it('answers a repeated or racing publish with the one stored publication (roadmap §7)', async () => {
    await store('raced');
    const answers = await inParallel(5, () =>
      publishQuestion(deps(), { id: 'raced', version: 1, reviewer, today }),
    );
    expect(new Set(answers.map((answer) => JSON.stringify(answer))).size).toBe(1);
    const again = await expectAtMostQueries(db, 1, () =>
      publishQuestion(deps(), { id: 'raced', version: 1, reviewer: 'someone-else', today }),
    );
    expect(again).toEqual(answers[0]);
  });

  it('publishes a question of text in seven statements', async () => {
    await store('budgeted');
    // One read before rendering; then the lock, the read again, the publication and its audit
    // row inside one transaction (ADR 0111).
    await expectAtMostQueries(db, 7, () =>
      publishQuestion(deps(), { id: 'budgeted', version: 1, reviewer, today }),
    );
  });
});

describe('EG-02, ADR 0096: what a publish refuses', () => {
  it.each([
    [
      'a reviewer who drafted the file',
      { id: 'example-home-galaxy', version: 1, reviewer: 'example-drafter' },
    ],
    [
      'a reviewer who checked the file',
      { id: 'example-home-galaxy', version: 1, reviewer: 'example-checker' },
    ],
    [
      'a reviewer that is not a handle',
      { id: 'example-home-galaxy', version: 1, reviewer: 'A Name' },
    ],
    ['a version that was never imported', { id: 'example-home-galaxy', version: 9, reviewer }],
  ])('%s', async (_, input) => {
    await expect(publishQuestion(deps(), { ...input, today })).rejects.toThrow(ContentRefusal);
  });

  it('a version of a retired question', async () => {
    await store('never-again');
    await retireItem(deps().db, 'question', 'never-again', 'example-reviewer');
    await expect(
      publishQuestion(deps(), { id: 'never-again', version: 1, reviewer, today }),
    ).rejects.toThrow(/retired/);
  });

  it('a typed key with no maxTypos, which the engine would grade with its own default (ADR 0096)', async () => {
    await store('typed-no-tolerance', {
      question: { type: 'type_answer', payload: { format: 'text' }, key: { accepted: ['Mars'] } },
    });
    await expect(
      publishQuestion(deps(), { id: 'typed-no-tolerance', version: 1, reviewer, today }),
    ).rejects.toThrow(ContentRefusal);
  });

  it('a code block in a language with no grammar, and an audio clip', async () => {
    await store('cobol', { prompt: [{ type: 'code', language: 'cobol', source: 'STOP RUN.' }] });
    await store('heard', {
      prompt: [{ type: 'audio', assetId: 'a-clip', transcript: 'A bird sings.' }],
    });
    await expect(
      publishQuestion(deps(), { id: 'cobol', version: 1, reviewer, today }),
    ).rejects.toThrow(/cobol/);
    await expect(
      publishQuestion(deps(), { id: 'heard', version: 1, reviewer, today }),
    ).rejects.toThrow(/audio/);
  });
});

describe('spec §11.3: rendering at publish', () => {
  it('renders math and code beside the blocks, which stay as authored', async () => {
    const prompt = [
      paragraph('What does this print?'),
      { type: 'code', language: 'python', source: 'print(1 + 1)' },
    ];
    const explanation = [{ type: 'math', latex: '1 + 1 = 2' }];
    await store('rendered', { prompt, explanation });
    const published = (
      await publishQuestion(deps(), { id: 'rendered', version: 1, reviewer, today })
    ).stored;
    expect(published.prompt).toEqual(prompt);
    expect(published.explanation.blocks).toEqual(explanation);
    expect(unrenderedBlocks(published.prompt, published.renderings)).toEqual([]);
    expect(
      unrenderedBlocks(published.explanation.blocks, published.explanation.renderings),
    ).toEqual([]);
    expect(published.renderings.math).toEqual([]);
    expect(published.explanation.renderings.math[0]?.speech).toBe('1 plus 1 equals 2');
  });
});

describe('spec §11.2: a published quiz pins its questions', () => {
  it('refuses a quiz with a question that is not published', async () => {
    await expect(
      publishQuiz(deps(), { id: 'example-science-warm-up', version: 1, reviewer, today }),
    ).rejects.toThrow(/example-home-galaxy/);
  });

  it('ADR 0114: refuses a collection with a quiz that is not published', async () => {
    await expect(
      publishCollection(deps(), { id: 'example-starter-quizzes', version: 1, reviewer, today }),
    ).rejects.toThrow(/quizzes that are not published: example-science-warm-up/);
  });

  it('pins each question to its newest publication, and keeps the pin', async () => {
    for (const id of quizQuestions.slice(1)) {
      await publishQuestion(deps(), { id, version: 1, reviewer, today });
    }
    const quiz = (
      await publishQuiz(deps(), { id: 'example-science-warm-up', version: 1, reviewer, today })
    ).stored;
    expect(quiz.questionRefs).toEqual(
      quizQuestions.map((id) => ({ id, version: id === 'example-red-planet' ? 2 : 1 })),
    );
    expect(await liveQuiz(deps().db, 'example-science-warm-up')).toEqual(quiz);
    // ADR 0114: four choice questions and a true-or-false at 20 s, two typed and one ordering
    // at 30 s (spec §10.3); two easy, four medium and two hard; no region tag.
    expect(quiz.card).toEqual({
      questionCount: 8,
      estimatedSeconds: 190,
      difficulty: 'medium',
      questionTypes: ['single_choice', 'true_false', 'type_answer', 'ordering'],
      regionTags: [],
    });

    const collection = (
      await publishCollection(deps(), {
        id: 'example-starter-quizzes',
        version: 1,
        reviewer,
        today,
      })
    ).stored;
    expect(collection).toMatchObject({
      slug: 'example-starter-quizzes',
      version: 1,
      quizzes: ['example-science-warm-up'],
    });

    await store('example-home-galaxy', {}, 2);
    await publishQuestion(deps(), { id: 'example-home-galaxy', version: 2, reviewer, today });
    expect(await publishedQuiz(deps().db, 'example-science-warm-up', 1)).toEqual(quiz);
  });
});

describe("spec §15.2, ADR 0059: an image over 150 KB can't be published", () => {
  it('publishes a picture as six variants under the limit, and renders it once', async () => {
    await media.put('originals/a-photo', await picture(24), 'image/png');
    await store('pictured', imageChoice(['a-photo', 'a-photo']));
    const published = (
      await publishQuestion(deps(), { id: 'pictured', version: 1, reviewer, today })
    ).stored;
    const [asset] = published.renderings.media;
    expect(imageAssetSchema.parse(asset)).toMatchObject({
      assetId: 'a-photo',
      width: 1200,
      height: 900,
    });
    const sources = imageAssetSchema.parse(asset).sources;
    expect(sources.map(({ format, width }) => `${format} ${String(width)}`).sort()).toEqual([
      'avif 1200',
      'avif 480',
      'avif 800',
      'webp 1200',
      'webp 480',
      'webp 800',
    ]);
    for (const source of sources) {
      expect(source.bytes).toBeLessThanOrEqual(150_000);
      const key = source.url.replace('https://media.example.com/', '');
      expect((await media.get(key))?.byteLength).toBe(source.bytes);
    }

    const before = media.keys().length;
    await store('pictured-again', imageChoice(['a-photo', 'a-photo']));
    const again = (
      await publishQuestion(deps(), { id: 'pictured-again', version: 1, reviewer, today })
    ).stored;
    expect(again.renderings.media).toEqual(published.renderings.media);
    expect(media.keys().length).toBe(before);
  });

  it('keeps a publication on the files it was published with when the original changes', async () => {
    await media.put('originals/redrawn', await picture(24), 'image/png');
    await store('redrawn', imageChoice(['redrawn', 'redrawn']));
    const first = (await publishQuestion(deps(), { id: 'redrawn', version: 1, reviewer, today }))
      .stored;
    const played = JSON.stringify(await publishedQuestion(deps().db, 'redrawn', 1));
    await media.put('originals/redrawn', await picture(12), 'image/png');
    await store('redrawn', imageChoice(['redrawn', 'redrawn']), 2);
    const second = (await publishQuestion(deps(), { id: 'redrawn', version: 2, reviewer, today }))
      .stored;
    expect(JSON.stringify(await publishedQuestion(deps().db, 'redrawn', 1))).toBe(played);
    expect(second.renderings.media).not.toEqual(first.renderings.media);
  });

  it('refuses a picture with a variant over 150,000 bytes, and stores nothing of it', async () => {
    await media.put('originals/noise', await picture(255, 1200), 'image/png');
    await store('too-heavy', imageChoice(['noise', 'noise']));
    const [assets, keys] = [await rows('media_assets'), media.keys().length];
    await expect(
      publishQuestion(deps(), { id: 'too-heavy', version: 1, reviewer, today }),
    ).rejects.toThrow(/150,000 bytes/);
    expect(await rows('media_assets')).toBe(assets);
    expect(media.keys().length).toBe(keys);
    expect(await publishedQuestion(deps().db, 'too-heavy', 1)).toBeUndefined();
  });

  it.each([
    ['with no original in the bucket', 'absent', undefined, /original/],
    ['narrower than the widest variant', 'narrow', () => picture(24, 800), /1200 pixels/],
    [
      'that is a GIF',
      'a-gif',
      async () =>
        // Tiny: the format is checked before any encoding, and a GIF of a full picture takes 15 s under load.
        sharp(await picture(24, 64))
          .gif()
          .toBuffer(),
      /PNG/,
    ],
    [
      'that is not a picture',
      'not-one',
      () => Promise.resolve(Buffer.from('<p>hello</p>')),
      /read/,
    ],
  ])('refuses a picture %s', async (_, assetId, original, message) => {
    if (original) await media.put(`originals/${assetId}`, await original(), 'image/png');
    await store(assetId, imageChoice([assetId, 'a-photo']));
    await expect(
      publishQuestion(deps(), { id: assetId, version: 1, reviewer, today }),
    ).rejects.toThrow(message);
  });
});

describe('ADR 0119: a daily is published as its body', () => {
  const date = '2027-01-04';
  const daily = (version: number, by = reviewer) =>
    publishDaily(deps(), { id: date, version, reviewer: by, today });
  // In play order: 3 easy, 3 medium, 2 hard.
  const questions = [
    'example-players-per-side',
    'example-romeo-and-juliet-author',
    'example-statue-of-liberty-gift',
    'example-prime-meridian',
    'example-how-plants-make-sugar',
    'example-bats-eyesight',
    'example-outer-planets-order',
    'example-temperature-base-unit',
  ];
  /** A later version of the daily's file, put in the store past the import. */
  const storeVersion = (version: number, parts: Record<string, unknown>) =>
    db.pool.query(
      `INSERT INTO content_versions (kind, id, version, file, file_hash) VALUES ('daily', $1, $2, $3::text::jsonb, md5($3::text))`,
      [
        date,
        version,
        JSON.stringify({ date, drafter: { person: 'example-drafter' }, questions, ...parts }),
      ],
    );

  it('EG-02: the drafter of a daily cannot approve it', async () => {
    await expect(daily(1, 'example-drafter')).rejects.toThrow(/can't review it/);
  });

  it('DLY-08: refuses a daily that names a question with no publication, by its id', async () => {
    await expect(daily(1)).rejects.toThrow(/not published: example-players-per-side/);
    expect(await liveDaily(deps().db, date)).toBeUndefined();
  });

  it('freezes the multipliers, the Standard limits and the rules under a token nobody can guess', async () => {
    for (const id of questions) await publishQuestion(deps(), { id, version: 1, reviewer, today });

    const racing = await inParallel(5, () => daily(1));
    const { stored } = await daily(1);

    expect(new Set(racing.map((published) => published.stored.contentVersion))).toEqual(
      new Set([stored.contentVersion]),
    );
    expect(stored.contentVersion).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(dailySetSchema.parse(stored)).toEqual(stored);
    expect(stored.date).toBe(date);
    expect(stored.questions.map((question) => question.id)).toEqual(questions);
    expect(stored.questions.map((question) => question.difficultyMultiplier)).toEqual([
      0.8, 0.8, 0.8, 1.15, 1.15, 1.15, 1.5, 1.5,
    ]);
    // Spec §10.3: 30 s to construct and 20 s to pick; the last two are an ordering and a choice.
    expect(stored.questions.map((question) => question.standardLimitMs).slice(-2)).toEqual([
      30_000, 20_000,
    ]);
    expect(stored.rules).toEqual({ scoring: specScoringConfig, tunables: specMvpTunables });
    expect(await liveDaily(deps().db, date)).toBe(stored.contentVersion);
    expect(await dailyBody(deps().db, date, stored.contentVersion)).toEqual(stored);
  });

  it('DLY-01: refuses a version that no longer runs easy to hard', async () => {
    await storeVersion(2, { questions: [...questions].reverse() });
    await expect(daily(2)).rejects.toThrow(/Open with an easy choice question/);
  });

  it("the owner's ruling: a correction is a new version under a new token, and the old body stays served", async () => {
    const first = await liveDaily(deps().db, date);
    // As staff publish a corrected question again: `revision` is raised and the bank imported.
    const bank = await bankAt();
    const corrected = {
      ...bank,
      files: bank.files.map((file) =>
        file.kind === 'daily' ? { ...file, text: `${file.text}revision: 1\n` } : file,
      ),
    };
    const { added } = await importBank(createDb(db.pool), corrected, today);
    expect(added).toContainEqual({ kind: 'daily', id: date, version: 3 });
    const { stored } = await daily(3);

    expect(stored.contentVersion).not.toBe(first);
    expect(await liveDaily(deps().db, date)).toBe(stored.contentVersion);
    expect(await dailyBody(deps().db, date, first ?? '')).toMatchObject({ contentVersion: first });
  });

  it("the owner's ruling: retiring a daily removes its date for good, and its bodies stay served", async () => {
    const live = (await liveDaily(deps().db, date)) ?? '';
    await retireItem(deps().db, 'daily', date, reviewer);

    expect(await liveDaily(deps().db, date)).toBeUndefined();
    expect(await dailyBody(deps().db, date, live)).toMatchObject({ contentVersion: live });
    await storeVersion(4, { drafter: { person: 'example-checker' } });
    await expect(daily(4)).rejects.toThrow(/is retired/);
  });
});

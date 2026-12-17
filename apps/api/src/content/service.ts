import { createHash, randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  buildEngineQuestion,
  collectionFileSchema,
  dailyFileSchema,
  dailyIndex,
  dailyRules,
  handleSchema,
  levelOf,
  quizFileSchema,
  readYaml,
  validateBank,
  typeMap,
  validateQuestion,
} from '@repo/content-tools';
import type {
  BankFile,
  CollectionFile,
  Issue,
  Level,
  QuestionFile,
  QuizFile,
} from '@repo/content-tools';
import { blockSchema } from '@repo/content-blocks';
import type { Block } from '@repo/content-blocks';
import { specMvpTunables, specScoringConfig, specTimingConfig } from '@repo/quiz-engine';
import * as z from 'zod';
import { cardOf, decodeCursor, difficulties, encodeCursor } from './catalogue.ts';
import type { QuizCard } from './catalogue.ts';
import type { MediaStore } from './media-store.ts';
import { pinnedSetOf, questionSetOf, standardLimitOf } from './snapshot.ts';
import type { QuestionPins } from './snapshot.ts';
import type { ContentFolder } from '@repo/content-tools/node';
import {
  dailySetSchema,
  imageAssetSchema,
  publishedQuestionSchema,
  sessionQuestionSchema,
  unrenderedBlocks,
} from '@repo/contracts';
import type { DailySet, ImageAsset, QuestionSet, Renderings } from '@repo/contracts';
import { contentKindSchema } from '@repo/contracts/admin';
import type { ContentVersion, Rejection, ReviewQueue } from '@repo/contracts/admin';
import { maxPageSize } from '@repo/contracts';
import type { LocalDate } from '@repo/game-rules';
import { inTransaction } from '../db/client.ts';
import type { Db, Executor } from '../db/client.ts';
import * as queries from './queries.ts';
import type { Kind } from './queries.ts';
import { recordAudit } from '../staff/index.ts';
import { ContentRefusal } from './refusal.ts';

export interface ImportReport {
  /** Versions added: a new file's first, or a changed file's next. */
  readonly added: readonly { readonly kind: Kind; readonly id: string; readonly version: number }[];
  readonly unchanged: number;
  /** Files below `ready`, which were not stored (ADR 0082: building a question is not approval). */
  readonly refused: readonly { readonly path: string; readonly level: Level }[];
}

/** JSON with every object's keys in order, so a file's hash ignores how its YAML was laid out. */
const stable = (value: unknown): string =>
  JSON.stringify(value, (_, held: unknown) =>
    typeof held === 'object' && held !== null && !Array.isArray(held)
      ? Object.fromEntries(Object.entries(held).sort(([a], [b]) => (a < b ? -1 : 1)))
      : held,
  );

/** A ready file as the row its next version would be, less the version. */
function read(source: BankFile, today: LocalDate): { kind: Kind; id: string; file: unknown } {
  const refusal = new ContentRefusal(`${source.path} is ready in the bank but can't be stored.`);
  const { value } = readYaml(source.text);
  if (source.kind === 'quiz') {
    const quiz = quizFileSchema.safeParse(value);
    if (!quiz.success) throw refusal;
    return { kind: 'quiz', id: quiz.data.id, file: quiz.data };
  }
  if (source.kind === 'collection') {
    const collection = collectionFileSchema.safeParse(value);
    if (!collection.success) throw refusal;
    return { kind: 'collection', id: collection.data.slug, file: collection.data };
  }
  if (source.kind === 'daily') {
    const daily = dailyFileSchema.safeParse(value);
    if (!daily.success) throw refusal;
    return { kind: 'daily', id: daily.data.date, file: daily.data };
  }
  const { file } = validateQuestion(value, { today });
  const built = file && asStored(file);
  if (built === undefined) throw refusal;
  return { kind: 'question', id: built.id, file: built };
}

/** A checked question file with its key as built, or nothing when the build does not parse. */
function asStored(file: QuestionFile) {
  // The key as built carries maxTypos, which the engine would otherwise default (ADR 0096).
  const question = publishedQuestionSchema.safeParse(buildEngineQuestion(file));
  return question.success ? { ...file, question: question.data } : undefined;
}

const hashOf = (file: unknown): string => createHash('sha256').update(stable(file)).digest('hex');

/**
 * Stores every ready question, quiz, collection and daily of a content folder as a new version,
 * where it is new or has changed. A file below `ready` is left out and named; one invalid file refuses the folder.
 */
export async function importBank(
  db: Db,
  folder: ContentFolder,
  today: LocalDate,
): Promise<ImportReport> {
  if (folder.files.length === 0) throw new ContentRefusal('The folder holds no content files.');
  const report = validateBank({ files: folder.files }, { today });
  const invalid = [
    ...folder.strays.map((stray) => stray.path),
    ...report.files.filter((file) => file.level === 'invalid').map((file) => file.path),
  ];
  if (invalid.length > 0) {
    throw new ContentRefusal(
      `Nothing was imported. Run content:validate and fix: ${invalid.join(', ')}`,
    );
  }
  const levels = new Map(report.files.map((file) => [file.path, file.level]));
  const stored = folder.files.map((file) => ({ file, level: levels.get(file.path) ?? 'invalid' }));
  const ready = stored
    .filter(({ level }) => level === 'ready')
    .map(({ file }) => read(file, today))
    .map((row) => ({ ...row, fileHash: hashOf(row.file) }));

  const added = await inTransaction(db, async (tx) => {
    await queries.lockImport(tx);
    const newest = new Map(
      (await queries.newestVersions(tx)).map((row) => [`${row.kind}/${row.id}`, row]),
    );
    const next = ready.flatMap((row) => {
      const held = newest.get(`${row.kind}/${row.id}`);
      return held?.fileHash === row.fileHash ? [] : [{ ...row, version: (held?.version ?? 0) + 1 }];
    });
    await queries.insertVersions(tx, next);
    return next.map(({ kind, id, version }) => ({ kind, id, version }));
  });
  return {
    added,
    unchanged: ready.length - added.length,
    refused: stored
      .filter(({ level }) => level !== 'ready')
      .map(({ file, level }) => ({ path: file.path, level })),
  };
}

export interface PublishDeps {
  readonly db: Db;
  readonly media: MediaStore;
  /** The https address the bucket is served at, with no trailing slash. */
  readonly mediaBaseUrl: string;
}

export interface PublishInput {
  readonly id: string;
  readonly version: number;
  /** The handle of the member of staff who approved it: never the file's drafter or checker. */
  readonly reviewer: string;
  /** The day of the approval, for the file's check-by date (EG-53). */
  readonly today: LocalDate;
}

interface Decision {
  reviewer: string;
  at: string;
}

/** A publication as stored, and who approved it when. */
type Published<T> = Decision & { stored: T };

/** A question as stored once published: a session question less what a set freezes (ADR 0024 S3). */
const storedQuestionSchema = sessionQuestionSchema.omit({
  difficultyMultiplier: true,
  standardLimitMs: true,
});
export type StoredQuestion = z.infer<typeof storedQuestionSchema>;

export type StoredQuiz = Omit<QuizFile, 'questions' | 'drafter'> & {
  readonly version: number;
  /** Each question at the version that was live when the quiz was published (spec §11.2). */
  readonly questionRefs: readonly { readonly id: string; readonly version: number }[];
  /** What a list shows of the quiz, as its questions were when it was published (ADR 0114). */
  readonly card: QuizCard;
};

export type StoredCollection = CollectionFile & { readonly version: number };

/** A question's live publication with the labels of its file that a quiz's card reads. */
const cardRowSchema = z.object({
  id: z.string(),
  version: z.int(),
  published: z.unknown(),
  difficulty: z.enum(difficulties),
  regionTags: z.array(z.string()).nullish(),
});

/** What publishing adds to a quiz file. The rest was validated when the file was imported. */
const quizPinsSchema = z.looseObject({
  version: z.int(),
  questionRefs: z.array(z.object({ id: z.string(), version: z.int() })),
});
const storedQuiz = (published: unknown) => quizPinsSchema.parse(published) as unknown as StoredQuiz;

/** The config's values, which are constants until a store holds them (ADR 0088). */
const tunables = {
  scoring: specScoringConfig,
  timing: specTimingConfig,
  questionTypes: specMvpTunables,
};

const authorSchema = z.looseObject({ person: z.string().optional() }).optional();
type Author = z.infer<typeof authorSchema>;

/** The fields of a stored question version that publishing reads. */
const questionVersionSchema = z.looseObject({
  locale: z.string(),
  domain: z.string(),
  drafter: authorSchema,
  factCheck: z.looseObject({ checker: authorSchema }).optional(),
  prompt: z.array(blockSchema),
  explanation: z.array(blockSchema),
  sources: z.unknown(),
  question: publishedQuestionSchema,
});

const sha256Of = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const uniqueBy = <T>(items: readonly T[], key: (item: T) => string): T[] => [
  ...new Map(items.map((item) => [key(item), item])).values(),
];

/** The version to publish, or the publication it already has. */
async function toPublish(
  db: Db,
  kind: Kind,
  { id, version, reviewer }: PublishInput,
): Promise<Published<unknown> | { file: unknown }> {
  const held = await found(db, kind, id, version);
  const published = publishedOf(held);
  if (published !== undefined) return published;
  refuseDecided(held, kind, id, version);
  if (!handleSchema.safeParse(reviewer).success)
    throw new ContentRefusal('Name the reviewer by their handle.');
  return { file: held.file };
}

function publishedOf(held: queries.FoundVersion): Published<unknown> | undefined {
  return held.publishedBy === null || held.publishedAt === null
    ? undefined
    : { stored: held.published, reviewer: held.publishedBy, at: held.publishedAt.toISOString() };
}

async function found(executor: Executor, kind: Kind, id: string, version: number) {
  const held = await queries.findVersion(executor, kind, id, version);
  if (held === undefined) {
    throw new ContentRefusal(
      `There is no version ${String(version)} of the ${kind} "${id}".`,
      'not_found',
    );
  }
  return held;
}

/** Only an item's newest version, neither retired nor rejected, is open to a decision. */
function refuseDecided(held: queries.FoundVersion, kind: Kind, id: string, version: number): void {
  const closed =
    held.retiredAt !== null
      ? `The ${kind} "${id}" is retired.`
      : held.rejectedAt !== null
        ? `Version ${String(version)} of the ${kind} "${id}" was rejected.`
        : held.newest > version
          ? `Version ${String(version)} of the ${kind} "${id}" was replaced by version ${String(held.newest)}.`
          : undefined;
  if (closed !== undefined) throw new ContentRefusal(closed, 'conflict');
}

/** A reviewer is a second person: never the one who drafted or checked the file (EG-02). */
function refuseAuthor(reviewer: string, authors: readonly Author[]): void {
  if (authors.some((author) => author?.person === reviewer)) {
    throw new ContentRefusal(
      `"${reviewer}" drafted or checked this file, so can't review it.`,
      'author',
    );
  }
}

async function imageAsset(deps: PublishDeps, assetId: string): Promise<ImageAsset> {
  const original = await deps.media.get(`originals/${assetId}`);
  if (original === undefined) {
    throw new ContentRefusal(`The image "${assetId}" has no original at originals/${assetId}.`);
  }
  const sha256 = sha256Of(original);
  const held = await queries.findMediaAsset(deps.db, assetId, sha256);
  if (held !== undefined) return imageAssetSchema.parse(held);
  const { renderImage } = await import('./render-image.ts');
  const { asset, files } = await renderImage({
    assetId,
    sha256,
    original,
    baseUrl: deps.mediaBaseUrl,
  });
  await Promise.all(files.map((file) => deps.media.put(file.key, file.data, file.contentType)));
  await queries.insertMediaAsset(deps.db, { assetId, sha256, asset });
  return asset;
}

/** The math and code of some blocks. A renderer loads only for a block that needs one. */
async function drawingsOf(blocks: readonly Block[]): Promise<Omit<Renderings, 'media'>> {
  if (blocks.some((block) => block.type === 'audio')) {
    throw new ContentRefusal("An audio clip can't be published yet.");
  }
  const math = uniqueBy(
    blocks.filter((block) => block.type === 'math'),
    (block) => block.latex,
  );
  const code = uniqueBy(
    blocks.filter((block) => block.type === 'code'),
    (block) => JSON.stringify([block.language, block.source]),
  );
  return {
    math:
      math.length === 0
        ? []
        : await import('./render-math.ts').then(({ renderMath }) =>
            math.map((block) => renderMath(block.latex)),
          ),
    code:
      code.length === 0
        ? []
        : await import('./render-code.ts').then(({ renderCode }) => code.map(renderCode)),
  };
}

async function mediaOf(deps: PublishDeps, blocks: readonly Block[]): Promise<ImageAsset[]> {
  const images = uniqueBy(
    blocks.filter((block) => block.type === 'image'),
    (block) => block.assetId,
  );
  const media: ImageAsset[] = [];
  for (const { assetId } of images) media.push(await imageAsset(deps, assetId));
  return media;
}

/** Every block a player sees before answering: the prompt's, then the payload's. */
function shownBlocks(file: z.infer<typeof questionVersionSchema>): Block[] {
  const { blockLists, mediaPaths } = typeMap[file.question.type];
  const inPayload = (path: readonly (string | number)[]): unknown =>
    path.reduce<unknown>(
      (held, key) => (held as Record<string, unknown>)[key],
      file.question.payload,
    );
  return [
    ...file.prompt,
    ...blockLists(file.question).flatMap((path) => z.array(blockSchema).parse(inPayload(path))),
    ...mediaPaths(file.question).map((path) => blockSchema.parse(inPayload(path))),
  ];
}

/**
 * Renders a version's math, code and images and stores the result as its publication. A version
 * already published answers with what is stored, so a retry is safe and nothing published changes.
 */
export async function publishQuestion(
  deps: PublishDeps,
  input: PublishInput,
): Promise<Published<StoredQuestion>> {
  const found = await toPublish(deps.db, 'question', input);
  if ('stored' in found) return { ...found, stored: storedQuestionSchema.parse(found.stored) };
  const version = questionVersionSchema.safeParse(found.file);
  if (!version.success) {
    throw new ContentRefusal(
      `The question "${input.id}" can't be published: ${z.prettifyError(version.error)}`,
    );
  }
  const file = version.data;
  refuseAuthor(input.reviewer, [file.drafter, file.factCheck?.checker]);
  // Only the date: a file with an image is a draft to the other rules, and it publishes here.
  const overdue = validateQuestion(found.file, { today: input.today }).issues.filter(
    (issue) => issue.code === 'time.check_by',
  );
  if (overdue.length > 0) throw new ContentRefusal(told(overdue));
  const shown = shownBlocks(file);
  // Every formula and listing before any image: an image uploads, and those refuse without one.
  const drawn = await drawingsOf(shown);
  const explained = await drawingsOf(file.explanation);
  const parsed = storedQuestionSchema.safeParse({
    id: input.id,
    version: input.version,
    domain: file.domain,
    locale: file.locale,
    prompt: file.prompt,
    renderings: { ...drawn, media: await mediaOf(deps, shown) },
    question: file.question,
    explanation: {
      blocks: file.explanation,
      sources: file.sources,
      renderings: { ...explained, media: await mediaOf(deps, file.explanation) },
    },
  });
  if (!parsed.success) {
    throw new ContentRefusal(
      `The question "${input.id}" can't be published: ${z.prettifyError(parsed.error)}`,
    );
  }
  const { renderings, explanation } = parsed.data;
  if (
    unrenderedBlocks(shown, renderings).length > 0 ||
    unrenderedBlocks(explanation.blocks, explanation.renderings).length > 0
  ) {
    throw new ContentRefusal(`The question "${input.id}" has a block with no rendering.`);
  }
  const published = await store(deps.db, 'question', input, parsed.data);
  return { ...published, stored: storedQuestionSchema.parse(published.stored) };
}

/** Publishes a quiz with each of its questions pinned to that question's newest publication. */
export async function publishQuiz(
  deps: PublishDeps,
  input: PublishInput,
): Promise<Published<StoredQuiz>> {
  const found = await toPublish(deps.db, 'quiz', input);
  if ('stored' in found) return { ...found, stored: storedQuiz(found.stored) };
  const file = quizFileSchema.safeParse(found.file);
  if (!file.success) {
    throw new ContentRefusal(
      `The quiz "${input.id}" can't be published: ${z.prettifyError(file.error)}`,
    );
  }
  const { questions, drafter, ...shown } = file.data;
  refuseAuthor(input.reviewer, [drafter]);
  const live = new Map(
    (await queries.livePublications(deps.db, 'question', questions)).map((row) => [row.id, row]),
  );
  const missing = questions.filter((id) => !live.has(id));
  if (missing.length > 0) {
    throw new ContentRefusal(
      `The quiz "${input.id}" names questions that are not published: ${missing.join(', ')}`,
    );
  }
  const rows = z.array(cardRowSchema).safeParse(questions.flatMap((id) => live.get(id) ?? []));
  if (!rows.success) {
    throw new ContentRefusal(
      `The quiz "${input.id}" can't be published: ${z.prettifyError(rows.error)}`,
    );
  }
  const card = cardOf(
    rows.data.map(({ published, difficulty, regionTags }) => {
      const stored = published as StoredQuestion;
      return {
        type: stored.question.type,
        limitMs: standardLimitOf(stored, tunables.timing),
        difficulty,
        regionTags: regionTags ?? [],
      };
    }),
  );
  const questionRefs = rows.data.map(({ id, version }) => ({ id, version }));
  const quiz: StoredQuiz = { ...shown, version: input.version, questionRefs, card };
  const published = await store(deps.db, 'quiz', input, quiz);
  return { ...published, stored: storedQuiz(published.stored) };
}

/** Publishes a collection. It pins nothing: a collection shows each quiz as it is live. */
export async function publishCollection(
  deps: PublishDeps,
  input: PublishInput,
): Promise<Published<StoredCollection>> {
  const found = await toPublish(deps.db, 'collection', input);
  if ('stored' in found) return { ...found, stored: found.stored as StoredCollection };
  const file = collectionFileSchema.safeParse(found.file);
  if (!file.success) {
    throw new ContentRefusal(
      `The collection "${input.id}" can't be published: ${z.prettifyError(file.error)}`,
    );
  }
  const live = new Set(
    (await queries.livePublications(deps.db, 'quiz', file.data.quizzes)).map((row) => row.id),
  );
  const missing = file.data.quizzes.filter((id) => !live.has(id));
  if (missing.length > 0) {
    throw new ContentRefusal(
      `The collection "${input.id}" names quizzes that are not published: ${missing.join(', ')}`,
    );
  }
  const collection: StoredCollection = { ...file.data, version: input.version };
  const published = await store(deps.db, 'collection', input, collection);
  return { ...published, stored: published.stored as StoredCollection };
}

/**
 * Publishes a daily as its body (ADR 0119): the set a session of its date plays, built once from
 * the live publication of each question and stored under a content version nobody can guess.
 */
export async function publishDaily(
  deps: PublishDeps,
  input: PublishInput,
): Promise<Published<DailySet>> {
  const found = await toPublish(deps.db, 'daily', input);
  if ('stored' in found) return { ...found, stored: found.stored as DailySet };
  const file = dailyFileSchema.safeParse(found.file);
  if (!file.success) {
    throw new ContentRefusal(
      `The daily "${input.id}" can't be published: ${z.prettifyError(file.error)}`,
    );
  }
  const { date, drafter, questions } = file.data;
  refuseAuthor(input.reviewer, [drafter]);
  const live = new Map(
    (await queries.livePublications(deps.db, 'question', questions, { withFile: true })).map(
      (row) => [row.id, row],
    ),
  );
  // DLY-08: only a reviewed, published question enters a daily.
  const missing = questions.filter((id) => !live.has(id));
  if (missing.length > 0) {
    throw new ContentRefusal(
      `The daily "${input.id}" names questions that are not published: ${missing.join(', ')}`,
    );
  }
  // DLY-01 again, on the questions as they are live: an edit since the import can't break the set.
  const rows = questions.map((id) => {
    const held = validateQuestion(live.get(id)?.file, { today: input.today }).file;
    if (held === undefined) {
      throw new ContentRefusal(
        `The daily "${input.id}" names a question that no longer validates: ${id}`,
      );
    }
    return {
      id,
      file: held,
      difficulty: held.difficulty,
      stored: live.get(id)?.published as StoredQuestion,
    };
  });
  const entry = { path: input.id, file: file.data };
  const lookup = new Map(rows.map((row) => [row.id, { file: row.file, level: 'ready' as const }]));
  const broken = told(dailyRules(entry, lookup, dailyIndex([entry])));
  if (broken !== '') {
    throw new ContentRefusal(`The daily "${input.id}" can't be published.\n${broken}`);
  }
  const set = dailySetSchema.safeParse({
    ...questionSetOf(rows, tunables),
    date,
    contentVersion: randomBytes(16).toString('base64url'),
  });
  if (!set.success) {
    throw new ContentRefusal(
      `The daily "${input.id}" can't be published: ${z.prettifyError(set.error)}`,
    );
  }
  const published = await store(deps.db, 'daily', input, set.data);
  return { ...published, stored: published.stored as DailySet };
}

/**
 * Appends the publication and its audit row together, and answers with the stored publication: a
 * racing publish may have won, and then nothing is added. The item is locked first, so a
 * rejection or an edit that landed while this version rendered refuses it (ADR 0111).
 */
function store(
  db: Db,
  kind: Kind,
  input: PublishInput,
  published: unknown,
): Promise<Published<unknown>> {
  const { id, version, reviewer } = input;
  return inTransaction(db, async (tx) => {
    await queries.lockItem(tx, kind, id);
    const held = await found(tx, kind, id, version);
    const before = publishedOf(held);
    if (before !== undefined) return before;
    refuseDecided(held, kind, id, version);
    const at = await queries.insertPublication(tx, { kind, id, version, reviewer, published });
    await recordAudit(tx, { actor: reviewer, action: 'approve', kind, itemId: id, version });
    return { stored: published, reviewer, at: at.toISOString() };
  });
}

/** Approves a version, which publishes it, and answers who approved it and when. */
export async function approveVersion(
  deps: PublishDeps,
  kind: Kind,
  input: PublishInput,
): Promise<Decision> {
  const publish = {
    question: publishQuestion,
    quiz: publishQuiz,
    collection: publishCollection,
    daily: publishDaily,
  };
  const { reviewer, at } = await publish[kind](deps, input);
  return { reviewer, at };
}

/** Turns a version down. Safe to repeat: the first rejection stands. */
export function rejectVersion(
  db: Db,
  kind: Kind,
  input: Omit<PublishInput, 'today'> & Rejection,
): Promise<Decision> {
  const { id, version, reviewer, reason, note } = input;
  return inTransaction(db, async (tx) => {
    await queries.lockItem(tx, kind, id);
    const held = await found(tx, kind, id, version);
    if (held.rejectedBy !== null && held.rejectedAt !== null) {
      return { reviewer: held.rejectedBy, at: held.rejectedAt.toISOString() };
    }
    if (held.published !== null) {
      throw new ContentRefusal(
        `Version ${String(version)} of the ${kind} "${id}" is published.`,
        'conflict',
      );
    }
    refuseDecided(held, kind, id, version);
    const at = await queries.insertRejection(tx, { kind, id, version, reviewer, reason, note });
    await recordAudit(tx, {
      actor: reviewer,
      action: 'reject',
      kind,
      itemId: id,
      version,
      detail: { reason },
    });
    return { reviewer, at: at.toISOString() };
  });
}

const told = (issues: readonly Issue[]): string =>
  issues
    .filter((issue) => issue.severity !== 'warning')
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n');

/**
 * Stores a reviewer's edit of a question as the item's next version, if the file is still ready
 * for review (ADR 0082) and differs from the newest version. A11Y-10 is enforced here: an image
 * with no alt text, or a clip with no transcript, is an error of the file.
 */
export async function editVersion(
  db: Db,
  input: {
    kind: Kind;
    id: string;
    file: unknown;
    baseVersion: number;
    editor: string;
    today: LocalDate;
  },
): Promise<{ version: number; added: boolean }> {
  const { kind, id, baseVersion, editor } = input;
  if (kind !== 'question') {
    throw new ContentRefusal(`A ${kind} is edited as a file and imported again.`);
  }
  const { file, issues } = validateQuestion(input.file, { today: input.today });
  if (file === undefined || levelOf(issues) !== 'ready') {
    throw new ContentRefusal(`The file is not ready for review.\n${told(issues)}`);
  }
  const stored = asStored(file);
  if (stored === undefined || file.id !== id) {
    throw new ContentRefusal(`The file must keep the id "${id}" and build a question.`);
  }
  const fileHash = hashOf(stored);
  return inTransaction(db, async (tx) => {
    const item = await queries.lockItem(tx, kind, id);
    const newest = await queries.newestVersion(tx, kind, id);
    if (item === undefined || newest === undefined) {
      throw new ContentRefusal(`There is no ${kind} "${id}".`, 'not_found');
    }
    if (item.retiredAt !== null) {
      throw new ContentRefusal(`The ${kind} "${id}" is retired.`, 'conflict');
    }
    if (newest.fileHash === fileHash) return { version: newest.version, added: false };
    if (newest.version !== baseVersion) {
      throw new ContentRefusal(
        `Version ${String(baseVersion)} of the ${kind} "${id}" is no longer its newest: version ${String(newest.version)} is. Edit that one.`,
        'conflict',
      );
    }
    // Who may not approve is read from the file, so an edit cannot change it (EG-02).
    const before = newest.file as Partial<typeof stored>;
    if (
      !isDeepStrictEqual(stored.drafter, before.drafter) ||
      !isDeepStrictEqual(stored.factCheck, before.factCheck)
    ) {
      throw new ContentRefusal("An edit must keep the file's drafter and fact-check record.");
    }
    const version = newest.version + 1;
    await queries.insertEditedVersion(tx, {
      kind,
      id,
      version,
      file: stored,
      fileHash,
      editedBy: editor,
    });
    await recordAudit(tx, { actor: editor, action: 'edit', kind, itemId: id, version });
    return { version, added: true };
  });
}

const QUEUE_CURSOR = z.tuple([z.iso.datetime({ precision: 6 }), contentKindSchema, z.string()]);

/** One page of the versions waiting for review, oldest first, and how many wait in all. */
export async function reviewQueue(
  db: Db,
  filter: { kind?: Kind; domain?: string; cursor?: string; limit?: number },
): Promise<ReviewQueue> {
  const limit = filter.limit ?? maxPageSize;
  const after = decodeCursor(QUEUE_CURSOR, filter.cursor);
  const rows = await queries.reviewQueue(db, { ...filter, after }, limit + 1);
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map((row) => ({
      kind: row.kind,
      id: row.id,
      version: row.version,
      createdAt: new Date(row.created_at).toISOString(),
      domain: row.domain,
      questionType: row.question_type,
      difficulty: row.difficulty,
    })),
    nextCursor:
      rows.length > limit && last !== undefined
        ? encodeCursor([last.created_at, last.kind, last.id])
        : null,
    waiting: await queries.countWaiting(db, filter),
  };
}

/** How a version's math and code will be drawn, or why they can't be. No image is fetched. */
async function preview(
  kind: Kind,
  file: unknown,
): Promise<Pick<ContentVersion, 'renderings' | 'renderRefusal'>> {
  if (kind !== 'question')
    return { renderings: { math: [], code: [], media: [] }, renderRefusal: null };
  const parsed = questionVersionSchema.safeParse(file);
  if (!parsed.success) return { renderings: null, renderRefusal: z.prettifyError(parsed.error) };
  try {
    const drawn = await drawingsOf([...shownBlocks(parsed.data), ...parsed.data.explanation]);
    return { renderings: { ...drawn, media: [] }, renderRefusal: null };
  } catch (error) {
    if (!(error instanceof ContentRefusal)) throw error;
    return { renderings: null, renderRefusal: error.message };
  }
}

const setSchemas = {
  quiz: quizFileSchema,
  collection: collectionFileSchema,
  daily: dailyFileSchema,
};

/** One version as a reviewer reads it: the file, what the checks say today, and its decisions. */
export async function reviewVersion(
  db: Db,
  kind: Kind,
  id: string,
  version: number,
  today: LocalDate,
): Promise<ContentVersion> {
  const held = await found(db, kind, id, version);
  const parsed = kind === 'question' ? undefined : setSchemas[kind].safeParse(held.file);
  const issues =
    parsed === undefined
      ? validateQuestion(held.file, { today }).issues
      : (parsed.error?.issues ?? []).map((issue) => ({
          path: issue.path as (string | number)[],
          code: 'schema.invalid',
          severity: 'error' as const,
          message: issue.message,
        }));
  return {
    kind,
    id,
    version,
    newestVersion: held.newest,
    createdAt: held.createdAt.toISOString(),
    editedBy: held.editedBy,
    status:
      held.retiredAt !== null
        ? 'retired'
        : held.published !== null
          ? 'published'
          : held.rejectedAt !== null
            ? 'rejected'
            : held.newest > version
              ? 'superseded'
              : 'in_review',
    file: held.file as Record<string, unknown>,
    level: levelOf(issues as Issue[]),
    issues: issues
      .slice(0, 200)
      .map(({ path, code, severity, message }) => ({ path, code, severity, message })),
    ...(await preview(kind, held.file)),
    publication:
      held.publishedBy !== null && held.publishedAt !== null
        ? { reviewer: held.publishedBy, at: held.publishedAt.toISOString() }
        : null,
    rejection:
      held.rejectedBy !== null && held.rejectedAt !== null
        ? {
            reviewer: held.rejectedBy,
            at: held.rejectedAt.toISOString(),
            reason: held.rejectionReason as Rejection['reason'],
            note: held.rejectionNote,
          }
        : null,
    retiredAt: held.retiredAt?.toISOString() ?? null,
  };
}

// A publication is validated before it is stored and never updated, so a read doesn't parse it again.

/** The version a session played, retired or not. */
export const publishedQuestion = (db: Db, id: string, version: number) =>
  queries.findPublication(db, 'question', id, version) as Promise<StoredQuestion | undefined>;

export const publishedQuiz = (db: Db, id: string, version: number) =>
  queries.findPublication(db, 'quiz', id, version) as Promise<StoredQuiz | undefined>;

/** The highest version published, which is what a new session is given. Nothing once retired. */
export const liveQuestion = async (db: Db, id: string) =>
  (await queries.livePublications(db, 'question', [id]))[0]?.published as
    StoredQuestion | undefined;

/** The quiz as a new session is given it: nothing once it or one of its questions is retired. */
export const liveQuiz = async (db: Db, id: string) =>
  (await queries.livePage(db, 'quiz', { id }, 1))[0]?.published as StoredQuiz | undefined;

/**
 * What a new session of the quiz plays: each question at its live version, in play order (ADR
 * 0114). Nothing once the quiz or one of its questions is retired.
 */
export async function liveQuizSet(
  db: Db,
  quizId: string,
): Promise<{ version: number; set: QuestionSet } | undefined> {
  const quiz = await liveQuiz(db, quizId);
  if (quiz === undefined) return undefined;
  const ids = quiz.questionRefs.map((ref) => ref.id);
  const live = new Map(
    (await queries.livePublications(db, 'question', ids)).map((row) => [row.id, row]),
  );
  const rows = ids.flatMap((id) => live.get(id) ?? []);
  // One was retired after the quiz was read.
  if (rows.length < ids.length) return undefined;
  const set = questionSetOf(
    rows.map((row) => ({
      stored: row.published as StoredQuestion,
      difficulty: cardRowSchema.parse(row).difficulty,
    })),
    tunables,
  );
  return { version: quiz.version, set };
}

/** The set a session pinned, whatever has been corrected or retired since (spec §11.2). */
export const pinnedSet = async (db: Db, pins: QuestionPins): Promise<QuestionSet> =>
  pinnedSetOf(pins, (await queries.pinnedQuestions(db, pins.questions)) as StoredQuestion[]);

/** The content version a new session of the date is given. Nothing once the daily is retired. */
export const liveDaily = (db: Db, date: string) => queries.liveDailyVersion(db, date);

/** The body a session holds, whatever has been retired since (spec §11.2). */
export const dailyBody = (db: Db, date: string, contentVersion: string) =>
  queries.findDailyBody(db, date, contentVersion) as Promise<DailySet | undefined>;

/**
 * A retired item is never served again and stays readable by version (spec §11.2). Nothing
 * un-retires one. Safe to repeat: only the first call is recorded.
 */
export function retireItem(db: Db, kind: Kind, id: string, actor: string): Promise<void> {
  return inTransaction(db, async (tx) => {
    if (!(await queries.lockItem(tx, kind, id))) {
      throw new ContentRefusal(`There is no ${kind} "${id}".`, 'not_found');
    }
    if (await queries.setRetired(tx, kind, id)) {
      await recordAudit(tx, { actor, action: 'retire', kind, itemId: id });
    }
  });
}

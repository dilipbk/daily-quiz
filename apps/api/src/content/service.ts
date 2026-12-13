import { createHash } from 'node:crypto';
import {
  buildEngineQuestion,
  handleSchema,
  quizFileSchema,
  readYaml,
  validateBank,
  typeMap,
  validateQuestion,
} from '@repo/content-tools';
import type { BankFile, Level, QuizFile } from '@repo/content-tools';
import { blockSchema } from '@repo/content-blocks';
import type { Block } from '@repo/content-blocks';
import * as z from 'zod';
import type { MediaStore } from './media-store.ts';
import type { ContentFolder } from '@repo/content-tools/node';
import {
  imageAssetSchema,
  publishedQuestionSchema,
  sessionQuestionSchema,
  unrenderedBlocks,
} from '@repo/contracts';
import type { ImageAsset, Renderings } from '@repo/contracts';
import type { LocalDate } from '@repo/game-rules';
import { inTransaction } from '../db/client.ts';
import type { Db } from '../db/client.ts';
import * as queries from './queries.ts';
import type { Kind } from './queries.ts';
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
  const { file } = validateQuestion(value, { today });
  if (file === undefined) throw refusal;
  // The key as built carries maxTypos, which the engine would otherwise default (ADR 0096).
  const question = publishedQuestionSchema.safeParse(buildEngineQuestion(file));
  if (!question.success) throw refusal;
  return { kind: 'question', id: file.id, file: { ...file, question: question.data } };
}

/**
 * Stores every ready question and quiz of a content folder as a new version, where it is new or
 * has changed. A file below `ready` is left out and named; one invalid file refuses the folder.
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
  // Daily sets and collections are validated with the bank and not stored.
  const levels = new Map(report.files.map((file) => [file.path, file.level]));
  const stored = folder.files
    .filter((file) => file.kind === 'question' || file.kind === 'quiz')
    .map((file) => ({ file, level: levels.get(file.path) ?? 'invalid' }));
  const ready = stored
    .filter(({ level }) => level === 'ready')
    .map(({ file }) => read(file, today))
    .map((row) => ({
      ...row,
      fileHash: createHash('sha256').update(stable(row.file)).digest('hex'),
    }));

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
  /** The handle of the person who approved it: never the file's drafter or checker. */
  readonly reviewer: string;
}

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
};

/** What publishing adds to a quiz file. The rest was validated when the file was imported. */
const quizPinsSchema = z.looseObject({
  version: z.int(),
  questionRefs: z.array(z.object({ id: z.string(), version: z.int() })),
});
const storedQuiz = (published: unknown) => quizPinsSchema.parse(published) as unknown as StoredQuiz;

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
): Promise<{ published: unknown } | { file: unknown }> {
  const held = await queries.findVersion(db, kind, id, version);
  if (held === undefined) {
    throw new ContentRefusal(`There is no version ${String(version)} of the ${kind} "${id}".`);
  }
  if (held.published !== null) return { published: held.published };
  if (held.retired) throw new ContentRefusal(`The ${kind} "${id}" is retired.`);
  if (!handleSchema.safeParse(reviewer).success)
    throw new ContentRefusal('Name the reviewer by their handle.');
  return { file: held.file };
}

/** A reviewer is a second person: never the one who drafted or checked the file (EG-02). */
function refuseAuthor(reviewer: string, authors: readonly Author[]): void {
  if (authors.some((author) => author?.person === reviewer)) {
    throw new ContentRefusal(`"${reviewer}" drafted or checked this file, so can't review it.`);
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

/**
 * Renders a version's math, code and images and stores the result as its publication. A version
 * already published answers with what is stored, so a retry is safe and nothing published changes.
 */
export async function publishQuestion(
  deps: PublishDeps,
  input: PublishInput,
): Promise<StoredQuestion> {
  const found = await toPublish(deps.db, 'question', input);
  if ('published' in found) return storedQuestionSchema.parse(found.published);
  const version = questionVersionSchema.safeParse(found.file);
  if (!version.success) {
    throw new ContentRefusal(
      `The question "${input.id}" can't be published: ${z.prettifyError(version.error)}`,
    );
  }
  const file = version.data;
  refuseAuthor(input.reviewer, [file.drafter, file.factCheck?.checker]);
  const { blockLists, mediaPaths } = typeMap[file.question.type];
  const inPayload = (path: readonly (string | number)[]): unknown =>
    path.reduce<unknown>(
      (held, key) => (held as Record<string, unknown>)[key],
      file.question.payload,
    );
  const shown = [
    ...file.prompt,
    ...blockLists(file.question).flatMap((path) => z.array(blockSchema).parse(inPayload(path))),
    ...mediaPaths(file.question).map((path) => blockSchema.parse(inPayload(path))),
  ];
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
  return storedQuestionSchema.parse(await store(deps.db, 'question', input, parsed.data));
}

/** Publishes a quiz with each of its questions pinned to that question's newest publication. */
export async function publishQuiz(deps: PublishDeps, input: PublishInput): Promise<StoredQuiz> {
  const found = await toPublish(deps.db, 'quiz', input);
  if ('published' in found) return storedQuiz(found.published);
  const file = quizFileSchema.safeParse(found.file);
  if (!file.success) {
    throw new ContentRefusal(
      `The quiz "${input.id}" can't be published: ${z.prettifyError(file.error)}`,
    );
  }
  const { questions, drafter, ...shown } = file.data;
  refuseAuthor(input.reviewer, [drafter]);
  const live = new Map(
    (await queries.livePublications(deps.db, 'question', questions)).map((row) => [
      row.id,
      row.version,
    ]),
  );
  const questionRefs = questions.flatMap((id) => {
    const version = live.get(id);
    return version === undefined ? [] : [{ id, version }];
  });
  const missing = questions.filter((id) => !live.has(id));
  if (missing.length > 0) {
    throw new ContentRefusal(
      `The quiz "${input.id}" names questions that are not published: ${missing.join(', ')}`,
    );
  }
  const quiz: StoredQuiz = { ...shown, version: input.version, questionRefs };
  return storedQuiz(await store(deps.db, 'quiz', input, quiz));
}

/** Appends the publication, and answers with the stored one: a racing publish may have won. */
async function store(
  db: Db,
  kind: Kind,
  input: PublishInput,
  published: unknown,
): Promise<unknown> {
  await queries.insertPublication(db, { kind, ...input, published });
  return queries.findPublication(db, kind, input.id, input.version);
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

export const liveQuiz = async (db: Db, id: string) =>
  (await queries.livePublications(db, 'quiz', [id]))[0]?.published as StoredQuiz | undefined;

/** A retired item is never served again and stays readable by version (spec §11.2). */
export async function retireItem(db: Db, kind: Kind, id: string): Promise<void> {
  if (!(await queries.setRetired(db, kind, id))) {
    throw new ContentRefusal(`There is no ${kind} "${id}".`);
  }
}

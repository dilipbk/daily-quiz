import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import type { Executor, Tx } from '../db/client.ts';
import {
  contentItems,
  contentPublications,
  contentRejections,
  contentVersions,
  mediaAssets,
} from './tables.ts';

export type Kind = 'question' | 'quiz' | 'collection' | 'daily';

interface VersionRow {
  readonly kind: Kind;
  readonly id: string;
  readonly version: number;
  readonly file: unknown;
  readonly fileHash: string;
}

// The most rows one INSERT carries: a 3,000-question bank stays well inside the statement timeout.
const CHUNK = 500;

const chunks = <T>(rows: readonly T[]): T[][] =>
  Array.from({ length: Math.ceil(rows.length / CHUNK) }, (_, i) =>
    rows.slice(i * CHUNK, (i + 1) * CHUNK),
  );

/** One import at a time, until `tx` ends: version numbers are read, then written. */
export async function lockImport(tx: Tx): Promise<void> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('content:import', 0))`);
}

/** The newest version of every item. */
export function newestVersions(
  executor: Executor,
): Promise<Pick<VersionRow, 'kind' | 'id' | 'version' | 'fileHash'>[]> {
  return executor
    .selectDistinctOn([contentVersions.kind, contentVersions.id], {
      kind: contentVersions.kind,
      id: contentVersions.id,
      version: contentVersions.version,
      fileHash: contentVersions.fileHash,
    })
    .from(contentVersions)
    .orderBy(contentVersions.kind, contentVersions.id, desc(contentVersions.version));
}

/** Appends versions, making the item of each first. */
export async function insertVersions(
  executor: Executor,
  rows: readonly VersionRow[],
): Promise<void> {
  for (const chunk of chunks(rows)) {
    await executor
      .insert(contentItems)
      .values(chunk.map(({ kind, id }) => ({ kind, id })))
      .onConflictDoNothing();
    await executor.insert(contentVersions).values(chunk).onConflictDoNothing();
  }
}

/** A version with everything decided about it, in one statement. */
export async function findVersion(executor: Executor, kind: Kind, id: string, version: number) {
  const [row] = await executor
    .select({
      file: contentVersions.file,
      fileHash: contentVersions.fileHash,
      createdAt: contentVersions.createdAt,
      editedBy: contentVersions.editedBy,
      retiredAt: contentItems.retiredAt,
      /** The item's highest version number. */
      newest: sql<number>`(SELECT max(n.version) FROM content_versions n
                            WHERE n.kind = ${contentVersions.kind} AND n.id = ${contentVersions.id})`,
      /** The publication of this version, when it has one. */
      published: contentPublications.published,
      publishedBy: contentPublications.reviewer,
      publishedAt: contentPublications.publishedAt,
      rejectedBy: contentRejections.reviewer,
      rejectedAt: contentRejections.rejectedAt,
      rejectionReason: contentRejections.reason,
      rejectionNote: contentRejections.note,
    })
    .from(contentVersions)
    .innerJoin(
      contentItems,
      and(eq(contentItems.kind, contentVersions.kind), eq(contentItems.id, contentVersions.id)),
    )
    .leftJoin(
      contentPublications,
      and(
        eq(contentPublications.kind, contentVersions.kind),
        eq(contentPublications.id, contentVersions.id),
        eq(contentPublications.version, contentVersions.version),
      ),
    )
    .leftJoin(
      contentRejections,
      and(
        eq(contentRejections.kind, contentVersions.kind),
        eq(contentRejections.id, contentVersions.id),
        eq(contentRejections.version, contentVersions.version),
      ),
    )
    .where(
      and(
        eq(contentVersions.kind, kind),
        eq(contentVersions.id, id),
        eq(contentVersions.version, version),
      ),
    );
  return row;
}

export type FoundVersion = NonNullable<Awaited<ReturnType<typeof findVersion>>>;

/** Holds the item until `tx` ends, so one decision at a time is made about it. False: no item. */
export async function lockItem(tx: Tx, kind: Kind, id: string) {
  const [row] = await tx
    .select({ retiredAt: contentItems.retiredAt })
    .from(contentItems)
    .where(and(eq(contentItems.kind, kind), eq(contentItems.id, id)))
    .for('update');
  return row;
}

/** When the publication was stored. */
export async function insertPublication(
  executor: Executor,
  row: { kind: Kind; id: string; version: number; published: unknown; reviewer: string },
): Promise<Date> {
  const [stored] = await executor
    .insert(contentPublications)
    .values(row)
    .returning({ at: contentPublications.publishedAt });
  if (stored === undefined) throw new Error('The publication insert returned no row.');
  return stored.at;
}

/** When the rejection was stored. */
export async function insertRejection(
  executor: Executor,
  row: typeof contentRejections.$inferInsert,
): Promise<Date> {
  const [stored] = await executor
    .insert(contentRejections)
    .values(row)
    .returning({ at: contentRejections.rejectedAt });
  if (stored === undefined) throw new Error('The rejection insert returned no row.');
  return stored.at;
}

/** A reviewer's edit, as the next version of an item that exists. */
export async function insertEditedVersion(
  executor: Executor,
  row: VersionRow & { editedBy: string },
): Promise<void> {
  await executor.insert(contentVersions).values(row);
}

export async function newestVersion(executor: Executor, kind: Kind, id: string) {
  const [row] = await executor
    .select({
      version: contentVersions.version,
      fileHash: contentVersions.fileHash,
      file: contentVersions.file,
    })
    .from(contentVersions)
    .where(and(eq(contentVersions.kind, kind), eq(contentVersions.id, id)))
    .orderBy(desc(contentVersions.version))
    .limit(1);
  return row;
}

export interface QueueFilter {
  readonly kind?: Kind;
  readonly domain?: string;
  /** The last row of the page before: its `createdAt` to the microsecond, kind and id. */
  readonly after?: readonly [createdAt: string, kind: string, id: string];
}

/** What waits for review: an item's newest version, not retired, published or rejected. */
const waiting = (filter: QueueFilter) => sql`
    FROM content_versions v
    JOIN content_items i ON i.kind = v.kind AND i.id = v.id
   WHERE i.retired_at IS NULL
     AND v.version = (SELECT max(n.version) FROM content_versions n
                       WHERE n.kind = v.kind AND n.id = v.id)
     AND NOT EXISTS (SELECT FROM content_publications p
                      WHERE p.kind = v.kind AND p.id = v.id AND p.version = v.version)
     AND NOT EXISTS (SELECT FROM content_rejections r
                      WHERE r.kind = v.kind AND r.id = v.id AND r.version = v.version)
     AND (${filter.kind ?? null}::text IS NULL OR v.kind = ${filter.kind ?? null})
     AND (${filter.domain ?? null}::text IS NULL OR v.file->>'domain' = ${filter.domain ?? null})`;

export interface QueueRow extends Record<string, unknown> {
  readonly kind: Kind;
  readonly id: string;
  readonly version: number;
  /** To the microsecond, which a `Date` would lose and the next page's cursor needs. */
  readonly created_at: string;
  readonly domain: string | null;
  readonly question_type: string | null;
  readonly difficulty: string | null;
}

/** Oldest first. One import stamps all its versions alike, so kind and id break the tie. */
export async function reviewQueue(
  executor: Executor,
  filter: QueueFilter,
  limit: number,
): Promise<QueueRow[]> {
  const [createdAt, kind, id] = filter.after ?? [null, null, null];
  const result = await executor.execute<QueueRow>(sql`
    SELECT v.kind, v.id, v.version,
           to_char(v.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
           v.file->>'domain' AS domain, v.file->'question'->>'type' AS question_type,
           v.file->>'difficulty' AS difficulty
    ${waiting(filter)}
     AND (${createdAt}::timestamptz IS NULL
          OR (v.created_at, v.kind, v.id) > (${createdAt}::timestamptz, ${kind}, ${id}))
   ORDER BY v.created_at, v.kind, v.id
   LIMIT ${limit}`);
  return result.rows;
}

export async function countWaiting(executor: Executor, filter: QueueFilter): Promise<number> {
  const result = await executor.execute<{ waiting: number }>(
    sql`SELECT count(*)::int AS waiting ${waiting(filter)}`,
  );
  return result.rows[0]?.waiting ?? 0;
}

export async function findPublication(
  executor: Executor,
  kind: Kind,
  id: string,
  version: number,
): Promise<unknown> {
  const [row] = await executor
    .select({ published: contentPublications.published })
    .from(contentPublications)
    .where(
      and(
        eq(contentPublications.kind, kind),
        eq(contentPublications.id, id),
        eq(contentPublications.version, version),
      ),
    );
  return row?.published;
}

/** The questions published at exactly these versions, retired or not, in no order. */
export async function pinnedQuestions(
  executor: Executor,
  pins: readonly { readonly id: string; readonly version: number }[],
): Promise<unknown[]> {
  const rows = await executor
    .select({ published: contentPublications.published })
    .from(contentPublications)
    .where(
      and(
        eq(contentPublications.kind, 'question'),
        or(
          ...pins.map(({ id, version }) =>
            and(eq(contentPublications.id, id), eq(contentPublications.version, version)),
          ),
        ),
      ),
    );
  return rows.map((row) => row.published);
}

/**
 * The newest publication of each item named that is not retired, with the two labels of its
 * version's file that a quiz's card is computed from, and the whole file when asked for.
 */
export function livePublications(
  executor: Executor,
  kind: Kind,
  ids: readonly string[],
  { withFile = false } = {},
): Promise<
  {
    id: string;
    version: number;
    published: unknown;
    file: unknown;
    difficulty: unknown;
    regionTags: unknown;
  }[]
> {
  return executor
    .selectDistinctOn([contentPublications.id], {
      id: contentPublications.id,
      version: contentPublications.version,
      published: contentPublications.published,
      file: withFile ? contentVersions.file : sql<unknown>`NULL`,
      difficulty: sql`${contentVersions.file}->'difficulty'`,
      regionTags: sql`${contentVersions.file}->'regionTags'`,
    })
    .from(contentPublications)
    .innerJoin(
      contentItems,
      and(
        eq(contentItems.kind, contentPublications.kind),
        eq(contentItems.id, contentPublications.id),
      ),
    )
    .innerJoin(
      contentVersions,
      and(
        eq(contentVersions.kind, contentPublications.kind),
        eq(contentVersions.id, contentPublications.id),
        eq(contentVersions.version, contentPublications.version),
      ),
    )
    .where(
      and(
        eq(contentPublications.kind, kind),
        inArray(contentPublications.id, [...ids]),
        sql`${contentItems.retiredAt} IS NULL`,
      ),
    )
    .orderBy(contentPublications.id, desc(contentPublications.version));
}

// The catalogue (ADR 0114). A row is an item that is not retired, with its newest publication.

/** The newest publication of the item `i`. */
const newestOf = sql`(SELECT n.version, n.published FROM content_publications n
                       WHERE n.kind = i.kind AND n.id = i.id ORDER BY n.version DESC LIMIT 1)`;

/** The serving rule: a quiz, published as `p`, is live only while none of its questions is retired. */
const noQuestionRetired = sql`NOT EXISTS (
    SELECT FROM jsonb_array_elements(p.published->'questionRefs') r
      JOIN content_items q ON q.kind = 'question' AND q.id = r->>'id'
     WHERE q.retired_at IS NOT NULL)`;

export interface LiveFilter {
  readonly id?: string;
  readonly domain?: string;
  readonly topic?: string;
  /** The last row of the page before: its `created_at` in microseconds since 1970, and its id. */
  readonly after?: readonly [createdAt: string, id: string];
}

export interface LiveRow extends Record<string, unknown> {
  readonly id: string;
  readonly created_at: string;
  readonly published: unknown;
}

/**
 * Live quizzes or collections, newest item first. Both sort keys are immutable, so a publish
 * between two pages moves no row (ADR 0114).
 */
export async function livePage(
  executor: Executor,
  kind: 'quiz' | 'collection',
  filter: LiveFilter,
  limit: number,
): Promise<LiveRow[]> {
  const [createdAt, id] = filter.after ?? [null, null];
  const result = await executor.execute<LiveRow>(sql`
    SELECT i.id, (extract(epoch FROM i.created_at) * 1000000)::bigint::text AS created_at,
           p.published
      FROM content_items i CROSS JOIN LATERAL ${newestOf} p
     WHERE i.kind = ${kind} AND i.retired_at IS NULL
       AND (${filter.id ?? null}::text IS NULL OR i.id = ${filter.id ?? null})
       AND (${filter.domain ?? null}::text IS NULL OR p.published->>'domain' = ${filter.domain ?? null})
       AND (${filter.topic ?? null}::text IS NULL OR p.published->>'topic' = ${filter.topic ?? null})
       AND ${kind === 'quiz' ? noQuestionRetired : sql`true`}
       AND (${createdAt}::bigint IS NULL
            OR (i.created_at, i.id)
               < ('epoch'::timestamptz + ${createdAt}::bigint * interval '1 microsecond', ${id}))
     ORDER BY i.created_at DESC, i.id DESC
     LIMIT ${limit}`);
  return result.rows;
}

export interface CollectionQuizRow extends Record<string, unknown> {
  readonly version: number;
  readonly collection: unknown;
  /** The quiz's place in the collection, from 1, and its publication; both null for no quiz. */
  readonly ordinal: number | null;
  readonly quiz: unknown;
}

/**
 * A collection that is not retired, at `version` or else its newest, and its live quizzes
 * after place `after`, in its own order. One row with no quiz when it has none; no row when
 * there is no such collection.
 */
export async function collectionQuizzes(
  executor: Executor,
  slug: string,
  at: { version?: number; after: number },
  limit: number,
): Promise<CollectionQuizRow[]> {
  const result = await executor.execute<CollectionQuizRow>(sql`
    WITH c AS (
      SELECT n.version, n.published
        FROM content_items i JOIN content_publications n ON n.kind = i.kind AND n.id = i.id
       WHERE i.kind = 'collection' AND i.id = ${slug} AND i.retired_at IS NULL
         AND (${at.version ?? null}::int IS NULL OR n.version = ${at.version ?? null})
       ORDER BY n.version DESC LIMIT 1)
    SELECT c.version, c.published AS collection, q.ordinal::int AS ordinal, q.published AS quiz
      FROM c LEFT JOIN LATERAL (
        SELECT e.ordinal, p.published
          FROM jsonb_array_elements_text(c.published->'quizzes') WITH ORDINALITY e(id, ordinal)
          JOIN content_items i ON i.kind = 'quiz' AND i.id = e.id AND i.retired_at IS NULL
         CROSS JOIN LATERAL ${newestOf} p
         WHERE e.ordinal > ${at.after} AND ${noQuestionRetired}
         ORDER BY e.ordinal LIMIT ${limit}) q ON true
     ORDER BY q.ordinal`);
  return result.rows;
}

// A daily's publication is its body, and its content version is a field of it (ADR 0119).
const contentVersionOf = sql<string>`${contentPublications.published}->>'contentVersion'`;

/** The content version of the date's newest publication, unless the daily is retired. */
export async function liveDailyVersion(
  executor: Executor,
  date: string,
): Promise<string | undefined> {
  const [row] = await executor
    .select({ contentVersion: contentVersionOf })
    .from(contentPublications)
    .innerJoin(
      contentItems,
      and(
        eq(contentItems.kind, contentPublications.kind),
        eq(contentItems.id, contentPublications.id),
      ),
    )
    .where(
      and(
        eq(contentPublications.kind, 'daily'),
        eq(contentPublications.id, date),
        isNull(contentItems.retiredAt),
      ),
    )
    .orderBy(desc(contentPublications.version))
    .limit(1);
  return row?.contentVersion;
}

/** The body published for the date under this content version. A date has few versions. */
export async function findDailyBody(
  executor: Executor,
  date: string,
  contentVersion: string,
): Promise<unknown> {
  const [row] = await executor
    .select({ published: contentPublications.published })
    .from(contentPublications)
    .where(
      and(
        eq(contentPublications.kind, 'daily'),
        eq(contentPublications.id, date),
        eq(contentVersionOf, contentVersion),
      ),
    );
  return row?.published;
}

/** False when the item was retired already. Nothing clears the column (spec §11.2). */
export async function setRetired(executor: Executor, kind: Kind, id: string): Promise<boolean> {
  const result = await executor
    .update(contentItems)
    .set({ retiredAt: sql`now()` })
    .where(
      and(eq(contentItems.kind, kind), eq(contentItems.id, id), isNull(contentItems.retiredAt)),
    );
  return (result.rowCount ?? 0) > 0;
}

export async function findMediaAsset(
  executor: Executor,
  assetId: string,
  sha256: string,
): Promise<unknown> {
  const [row] = await executor
    .select({ asset: mediaAssets.asset })
    .from(mediaAssets)
    .where(and(eq(mediaAssets.assetId, assetId), eq(mediaAssets.sha256, sha256)));
  return row?.asset;
}

export async function insertMediaAsset(
  executor: Executor,
  row: { assetId: string; sha256: string; asset: unknown },
): Promise<void> {
  await executor.insert(mediaAssets).values(row).onConflictDoNothing();
}

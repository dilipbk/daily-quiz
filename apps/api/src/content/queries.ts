import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Executor, Tx } from '../db/client.ts';
import { contentItems, contentPublications, contentVersions, mediaAssets } from './tables.ts';

export type Kind = 'question' | 'quiz';

export interface VersionRow {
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

export interface StoredVersion {
  readonly file: unknown;
  readonly retired: boolean;
  /** The publication of this version, when it has one. */
  readonly published: unknown;
}

export async function findVersion(
  executor: Executor,
  kind: Kind,
  id: string,
  version: number,
): Promise<StoredVersion | undefined> {
  const [row] = await executor
    .select({
      file: contentVersions.file,
      retired: sql<boolean>`${contentItems.retiredAt} IS NOT NULL`,
      published: contentPublications.published,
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
    .where(
      and(
        eq(contentVersions.kind, kind),
        eq(contentVersions.id, id),
        eq(contentVersions.version, version),
      ),
    );
  return row;
}

export async function insertPublication(
  executor: Executor,
  row: { kind: Kind; id: string; version: number; published: unknown; reviewer: string },
): Promise<void> {
  await executor.insert(contentPublications).values(row).onConflictDoNothing();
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

/** The newest publication of each item named that is not retired. */
export function livePublications(
  executor: Executor,
  kind: Kind,
  ids: readonly string[],
): Promise<{ id: string; version: number; published: unknown }[]> {
  return executor
    .selectDistinctOn([contentPublications.id], {
      id: contentPublications.id,
      version: contentPublications.version,
      published: contentPublications.published,
    })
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
        eq(contentPublications.kind, kind),
        inArray(contentPublications.id, [...ids]),
        sql`${contentItems.retiredAt} IS NULL`,
      ),
    )
    .orderBy(contentPublications.id, desc(contentPublications.version));
}

/** False when there is no such item. */
export async function setRetired(executor: Executor, kind: Kind, id: string): Promise<boolean> {
  const result = await executor
    .update(contentItems)
    .set({ retiredAt: sql`coalesce(${contentItems.retiredAt}, now())` })
    .where(and(eq(contentItems.kind, kind), eq(contentItems.id, id)));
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

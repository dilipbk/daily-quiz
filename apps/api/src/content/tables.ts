import {
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { DataMap } from '../db/data-map.ts';
import { staff } from '../staff/tables.ts';

// The migration is the schema (ADR 0080); this is its typed view, held to it by the drift test.

const kind = () => text('kind', { enum: ['question', 'quiz', 'collection', 'daily'] }).notNull();
const at = (name: string) => timestamp(name, { withTimezone: true });

export const contentItems = pgTable(
  'content_items',
  {
    kind: kind(),
    id: text('id').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
    retiredAt: at('retired_at'),
  },
  (table) => [
    primaryKey({ name: 'content_items_pkey', columns: [table.kind, table.id] }),
    // The order a catalogue list is walked in (ADR 0114).
    index('content_items_kind_created_at_id_idx').on(
      table.kind,
      table.createdAt.desc(),
      table.id.desc(),
    ),
  ],
);

export const contentVersions = pgTable(
  'content_versions',
  {
    kind: kind(),
    id: text('id').notNull(),
    version: integer('version').notNull(),
    file: jsonb('file').notNull(),
    fileHash: text('file_hash').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
    /** The reviewer whose edit this version is; none for an imported one (ADR 0111). */
    editedBy: text('edited_by').references(() => staff.handle),
  },
  (table) => [
    primaryKey({ name: 'content_versions_pkey', columns: [table.kind, table.id, table.version] }),
    foreignKey({
      name: 'content_versions_kind_id_fkey',
      columns: [table.kind, table.id],
      foreignColumns: [contentItems.kind, contentItems.id],
    }),
  ],
);

export const contentPublications = pgTable(
  'content_publications',
  {
    kind: kind(),
    id: text('id').notNull(),
    version: integer('version').notNull(),
    published: jsonb('published').notNull(),
    reviewer: text('reviewer')
      .notNull()
      .references(() => staff.handle),
    publishedAt: at('published_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      name: 'content_publications_pkey',
      columns: [table.kind, table.id, table.version],
    }),
    foreignKey({
      name: 'content_publications_kind_id_version_fkey',
      columns: [table.kind, table.id, table.version],
      foreignColumns: [contentVersions.kind, contentVersions.id, contentVersions.version],
    }),
  ],
);

export const contentRejections = pgTable(
  'content_rejections',
  {
    kind: kind(),
    id: text('id').notNull(),
    version: integer('version').notNull(),
    reviewer: text('reviewer')
      .notNull()
      .references(() => staff.handle),
    reason: text('reason').notNull(),
    note: text('note'),
    rejectedAt: at('rejected_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ name: 'content_rejections_pkey', columns: [table.kind, table.id, table.version] }),
    foreignKey({
      name: 'content_rejections_kind_id_version_fkey',
      columns: [table.kind, table.id, table.version],
      foreignColumns: [contentVersions.kind, contentVersions.id, contentVersions.version],
    }),
  ],
);

export const mediaAssets = pgTable(
  'media_assets',
  {
    assetId: text('asset_id').notNull(),
    sha256: text('sha256').notNull(),
    asset: jsonb('asset').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ name: 'media_assets_pkey', columns: [table.assetId, table.sha256] })],
);

// `state`, not `ledger`: the primary key is the natural key, and a ledger must have a second one.
// The grants still make the three append-only tables append-only.
export const dataMapEntries: DataMap = {
  'public.content_items': {
    area: 'content',
    kind: 'state',
    // Retiring is the admin role's (ADR 0111).
    grants: ['SELECT', 'INSERT'],
    columns: { kind: 'none', id: 'none', created_at: 'none', retired_at: 'none' },
  },
  'public.content_versions': {
    area: 'content',
    kind: 'state',
    grants: ['SELECT', 'INSERT'],
    columns: {
      kind: 'none',
      id: 'none',
      version: 'none',
      file: {
        class: 'none',
        reviewed:
          'A validated content file: blocks, the answer key, sources and the handles of staff or AI runs that drafted and checked it (ADR 0082). No player data.',
      },
      file_hash: 'none',
      created_at: 'none',
      edited_by: 'none',
    },
  },
  'public.content_publications': {
    area: 'content',
    kind: 'state',
    // Publishing is the admin role's (ADR 0111): the application only reads.
    grants: ['SELECT'],
    columns: {
      kind: 'none',
      id: 'none',
      version: 'none',
      published: {
        class: 'none',
        reviewed:
          'The published form of a version: its blocks, renderings, key and sources (ADR 0022). No player data.',
      },
      reviewer: 'none',
      published_at: 'none',
    },
  },
  'public.content_rejections': {
    area: 'content',
    kind: 'state',
    grants: [],
    columns: {
      kind: 'none',
      id: 'none',
      version: 'none',
      reviewer: 'none',
      reason: 'none',
      note: {
        class: 'none',
        reviewed: "A reviewer's words on why a version was turned down. No player data.",
      },
      rejected_at: 'none',
    },
  },
  'public.media_assets': {
    area: 'content',
    kind: 'state',
    grants: ['SELECT', 'INSERT'],
    columns: {
      asset_id: 'none',
      sha256: 'none',
      asset: {
        class: 'none',
        reviewed: 'An image as files to fetch: addresses, sizes and a placeholder (ADR 0022).',
      },
      created_at: 'none',
    },
  },
};

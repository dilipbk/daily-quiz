import type { MigrationBuilder } from 'node-pg-migrate';

// The order every catalogue list is walked in (ADR 0114): newest item first, then its id.
export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS content_items_kind_created_at_id_idx');
  pgm.sql(
    'CREATE INDEX CONCURRENTLY content_items_kind_created_at_id_idx ON content_items (kind, created_at DESC, id DESC)',
  );
}

export function down(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS content_items_kind_created_at_id_idx');
}

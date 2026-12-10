import type { MigrationBuilder } from 'node-pg-migrate';

// node-pg-migrate commits the migrations before this one first, with a `COMMIT;` of its own.
export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.createIndex('fixture_rows', 'ref', { name: 'fixture_rows_ref', concurrently: true });
}

import type { MigrationBuilder } from 'node-pg-migrate';

// A concurrent index alone in a migration of its own, as ADR 0080 and ADR 0093 shape one.
export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS players_created_at_idx');
  pgm.sql('CREATE INDEX CONCURRENTLY players_created_at_idx ON players (created_at)');
}

export function down(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS players_created_at_idx');
}

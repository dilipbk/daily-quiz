import type { MigrationBuilder } from 'node-pg-migrate';

// Breaks ADR 0093 rule 2: one concurrent index per migration.
export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS players_created_at_idx');
  pgm.sql('CREATE INDEX CONCURRENTLY players_created_at_idx ON players (created_at)');
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS players_id_created_at_idx');
  pgm.sql('CREATE INDEX CONCURRENTLY players_id_created_at_idx ON players (id, created_at)');
}

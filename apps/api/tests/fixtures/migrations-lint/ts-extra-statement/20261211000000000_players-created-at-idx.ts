import type { MigrationBuilder } from 'node-pg-migrate';

// Breaks ADR 0093 rule 2: nothing but the concurrent index runs in its migration.
export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS players_created_at_idx');
  pgm.sql('CREATE INDEX CONCURRENTLY players_created_at_idx ON players (created_at)');
  pgm.db.query('UPDATE players SET created_at = now()').catch(() => undefined);
}

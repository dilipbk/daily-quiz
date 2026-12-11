import type { MigrationBuilder } from 'node-pg-migrate';

// Breaks ADR 0093 rule 2: a build that failed half way leaves an invalid index of this name.
export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('CREATE INDEX CONCURRENTLY players_created_at_idx ON players (created_at)');
}

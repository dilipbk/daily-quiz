import type { MigrationBuilder } from 'node-pg-migrate';

// The get-or-create's guarantee for a quiz, and the index of its lookup (ADR 0124). Partial, so a
// daily's lookup stays on its own key.
export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS sessions_player_id_quiz_id_attempt_key');
  pgm.sql(
    'CREATE UNIQUE INDEX CONCURRENTLY sessions_player_id_quiz_id_attempt_key ON sessions (player_id, quiz_id, attempt) WHERE quiz_id IS NOT NULL',
  );
}

export function down(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS sessions_player_id_quiz_id_attempt_key');
}

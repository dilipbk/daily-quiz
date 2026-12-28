import type { MigrationBuilder } from 'node-pg-migrate';

// What a sign-in finds the expired sessions by (ADR 0141).
export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS auth_sessions_expires_at_idx');
  pgm.sql('CREATE INDEX CONCURRENTLY auth_sessions_expires_at_idx ON auth_sessions (expires_at)');
}

export function down(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS auth_sessions_expires_at_idx');
}

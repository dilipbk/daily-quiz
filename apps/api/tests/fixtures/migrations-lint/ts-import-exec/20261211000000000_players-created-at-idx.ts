import type { MigrationBuilder } from 'node-pg-migrate';
import { execSync } from 'node:child_process';

execSync('true');

export function up(pgm: MigrationBuilder): void {
  pgm.noTransaction();
  pgm.sql('DROP INDEX CONCURRENTLY IF EXISTS players_created_at_idx');
  pgm.sql('CREATE INDEX CONCURRENTLY players_created_at_idx ON players (created_at)');
}

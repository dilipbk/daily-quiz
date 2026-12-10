import type { MigrationBuilder } from 'node-pg-migrate';

// Queries inside `up` itself, before node-pg-migrate names the migration in its output: the
// failure must still be put on this migration, not on the one before.
export async function up(pgm: MigrationBuilder): Promise<void> {
  await pgm.db.query('SELECT ref::uuid FROM fixture_rows');
}

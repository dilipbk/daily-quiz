import type { MigrationBuilder } from 'node-pg-migrate';

// node-pg-migrate loads a .mts file as readily as a .ts one (finding 1).
export function up(pgm: MigrationBuilder): void {
  pgm.dropTable('players');
}

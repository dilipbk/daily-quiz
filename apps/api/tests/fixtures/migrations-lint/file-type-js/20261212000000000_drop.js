// node-pg-migrate loads a .js file as readily as a .ts one (finding 1).
export function up(pgm) {
  pgm.dropTable('players');
}

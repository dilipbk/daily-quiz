// The players module's public surface (ADR 0091). It has no route: other modules create and lock
// players through these, inside their own command's transaction. The table is exported for the
// seed, the one writer outside the module, and for tests.
export { insertPlayer, lockPlayer } from './queries.ts';
export { players } from './tables.ts';

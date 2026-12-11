// The players module's public surface (ADR 0091). It has no route: other modules create and lock
// players through these, inside their own command's transaction. The table is not exported: only
// the module writes to it (the seed and the tests reach tables.ts directly).
export { insertPlayer, lockPlayer } from './service.ts';

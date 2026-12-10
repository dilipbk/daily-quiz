// The players module's public surface (ADR 0091). It has no route: other modules create and lock
// players through these, inside their own command's transaction.
export { insertPlayer, lockPlayer } from './queries.ts';

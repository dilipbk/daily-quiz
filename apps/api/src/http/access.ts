// Who is calling (ADR 0085). Nobody can sign in until BE-03, so no request has a principal yet.

/** A caller the API knows: a player, or a member of staff. */
export type Principal =
  | { readonly kind: 'player'; readonly playerId: string }
  | { readonly kind: 'admin'; readonly adminId: string };

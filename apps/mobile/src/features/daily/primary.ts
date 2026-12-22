export type Primary = 'daily' | 'turn' | 'continue' | null;

/**
 * Which module holds Today's one primary (DS-04 decision 4, ADR 0132): the daily card while the
 * daily is still to play, else the first "Your turn" card, else the first session to continue.
 */
export function primaryOf({
  daily,
  turn,
  continuing,
}: {
  /** The daily is available, in progress, loading or failed: not yet done. */
  daily: boolean;
  turn: number;
  continuing: number;
}): Primary {
  if (daily) return 'daily';
  if (turn > 0) return 'turn';
  if (continuing > 0) return 'continue';
  return null;
}

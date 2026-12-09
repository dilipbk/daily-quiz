// How many requests a caller may make (ADR 0086). The numbers are ours, since the spec gives
// none; QA-08 and QA-09 revisit them.

export interface Limit {
  /** Requests in one bucket share a count. */
  readonly bucket: string;
  readonly max: number;
  readonly windowMs: number;
}

/** Who is counted: a signed-in principal, or the client address of a request with none. */
export interface Caller {
  readonly kind: 'principal' | 'address';
  readonly id: string;
}

const MINUTE_MS = 60_000;

const defaults: Readonly<Record<Caller['kind'], Limit>> = {
  principal: { bucket: 'default', max: 120, windowMs: MINUTE_MS },
  // Higher: many players behind one carrier or school network can share an address.
  address: { bucket: 'default', max: 300, windowMs: MINUTE_MS },
};

/**
 * The limit on one endpoint for a caller of this kind. Every route shares one bucket until BE-03
 * gives `auth.guest` a harder limit of its own (roadmap §7).
 */
export function limitFor(endpointId: string, kind: Caller['kind']): Limit {
  return defaults[kind];
}

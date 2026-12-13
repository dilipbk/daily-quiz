// How many requests a caller may make (ADR 0086). The numbers are ours, since the spec gives
// none; QA-08 and QA-09 revisit them.

export interface Limit {
  /** Requests in one bucket share a count. */
  readonly bucket: string;
  readonly max: number;
  readonly windowMs: number;
}

/**
 * Who is counted: a signed-in principal, the client address of a request with none, the device a
 * refused guest call names, or the handle a refused staff sign-in names.
 */
export interface Caller {
  readonly kind: 'principal' | 'address' | 'device' | 'handle';
  readonly id: string;
}

const MINUTE_MS = 60_000;

const defaults: Readonly<Record<'principal' | 'address', Limit>> = {
  principal: { bucket: 'default', max: 120, windowMs: MINUTE_MS },
  // Higher: many players behind one carrier or school network can share an address.
  address: { bucket: 'default', max: 300, windowMs: MINUTE_MS },
};

const GUEST = 'auth.guest';
const TEN_MINUTES_MS = 10 * MINUTE_MS;

// A whole carrier can share an address. A device is counted only for a wrong secret (ADR 0106).
const guestLimits: Readonly<Record<'address' | 'device', Limit>> = {
  address: { bucket: GUEST, max: 600, windowMs: TEN_MINUTES_MS },
  device: { bucket: `${GUEST}.device`, max: 10, windowMs: TEN_MINUTES_MS },
};

const STAFF_SIGN_IN = 'admin.signIn';

// A few staff, so the address limit is low. A handle is counted only for a wrong password, as a
// device is for a wrong secret (ADR 0111).
const staffLimits: Readonly<Record<'address' | 'handle', Limit>> = {
  address: { bucket: STAFF_SIGN_IN, max: 30, windowMs: TEN_MINUTES_MS },
  handle: { bucket: `${STAFF_SIGN_IN}.handle`, max: 10, windowMs: TEN_MINUTES_MS },
};

/** True for an endpoint counted by address even when its caller is signed in (ADR 0106). */
export function countedByAddress(endpointId: string): boolean {
  return endpointId === GUEST || endpointId === STAFF_SIGN_IN;
}

/** The limit on one endpoint for a caller of this kind. Only `auth.guest` counts a device. */
export function limitFor(endpointId: string, kind: Caller['kind']): Limit {
  if (kind === 'device') return guestLimits.device;
  if (kind === 'handle') return staffLimits.handle;
  if (endpointId === GUEST) return guestLimits.address;
  if (endpointId === STAFF_SIGN_IN) return staffLimits.address;
  return defaults[kind];
}

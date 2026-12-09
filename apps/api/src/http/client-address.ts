// The client's address, for the rate limit of a request with no principal (ADR 0086). It is the
// socket's, unless `CLIENT_IP_HEADER` names a header that the proxy in front writes. No other
// header is read: a client could write any of them, and mint itself a fresh bucket per request.
import { isIP } from 'node:net';
import type { Context } from 'hono';
import type { ApiEnv } from '../app.ts';
import type { Logger } from '../observability/log.ts';

/** The longest IP address in text: `ffff:ffff:ffff:ffff:ffff:ffff:255.255.255.255`. */
const MAX_ADDRESS_LENGTH = 45;

/** The request's client address, or `unknown` when it has neither a trusted header nor a socket. */
export function clientAddressOf(c: Context<ApiEnv>, headerName: string | undefined): string {
  if (headerName !== undefined) {
    const value = c.req.header(headerName);
    const address = value === undefined ? undefined : oneAddress(value);
    if (address !== undefined) return address;
  }
  const socket = socketAddressOf(c.env);
  return (socket === undefined ? undefined : oneAddress(socket)) ?? 'unknown';
}

/** The remote address @hono/node-server passes beside the request; there is none in a test. */
function socketAddressOf(env: unknown): string | undefined {
  if (typeof env !== 'object' || env === null || !('incoming' in env)) return undefined;
  const { incoming } = env as { incoming?: { socket?: { remoteAddress?: unknown } } };
  const address = incoming?.socket?.remoteAddress;
  return typeof address === 'string' ? address : undefined;
}

/**
 * `value` when it is exactly one IP address, written one way so that one client has one key: IPv6
 * short and lowercase, and an IPv4 address mapped into IPv6 as IPv4. Otherwise `undefined`: a
 * list, a host name, a port or anything over 45 characters.
 */
function oneAddress(value: string): string | undefined {
  if (value.length > MAX_ADDRESS_LENGTH) return undefined;
  const version = isIP(value);
  if (version === 4) return value;
  if (version !== 6) return undefined;
  // The URL parser writes IPv6 in its canonical form; it refuses a zone, which isIP accepts.
  const host = URL.parse(`http://[${value}]/`)?.hostname.slice(1, -1) ?? value.toLowerCase();
  const mapped = /^::ffff:(?<high>[0-9a-f]{1,4}):(?<low>[0-9a-f]{1,4})$/.exec(host)?.groups;
  if (mapped?.high === undefined || mapped.low === undefined) return host;
  const high = Number.parseInt(mapped.high, 16);
  const low = Number.parseInt(mapped.low, 16);
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
}

/**
 * The start line about client addresses. With no trusted header it warns: behind a proxy, every
 * caller would come from the proxy's address and share one bucket (ADR 0086).
 */
export function announceClientAddress(logger: Logger, headerName: string | undefined): void {
  if (headerName === undefined) {
    logger.warn(
      'CLIENT_IP_HEADER is not set: the rate limit keys on the socket address, so behind a proxy every caller shares one bucket',
    );
  } else {
    logger.info('the rate limit keys on the client address from a trusted header', {
      clientIpHeader: headerName,
    });
  }
}

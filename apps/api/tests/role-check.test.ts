import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { checkApplicationRole } from '../src/db/role-check.ts';

// Which connection failures mean "the database is unreachable" and which must stop the API
// (D2, ADR 0079, BE-02). Only an outage is answered; a misconfiguration is thrown as it is.

/** A pool whose every connection attempt fails with `error`. */
function failingPool(error: Error): Pool {
  return { connect: () => Promise.reject(error) } as unknown as Pool;
}

/** A Node socket error, as `net` and `dns` raise them: a code, no `severity`. */
function nodeError(code: string): Error {
  return Object.assign(new Error(`${code} 10.0.0.1:5432`), { code });
}

/** An error the server sent: pg sets `severity` and the SQLSTATE as `code`. */
function serverError(code: string): Error {
  return Object.assign(new Error('from the server'), { code, severity: 'FATAL' });
}

async function outcome(error: Error): Promise<unknown> {
  return checkApplicationRole(failingPool(error), 1_000).catch((thrown: unknown) => thrown);
}

describe('checkApplicationRole on a failed connection', () => {
  it.each([
    'ECONNREFUSED',
    'ETIMEDOUT',
    'EHOSTUNREACH',
    'ENETUNREACH',
    'ECONNRESET',
    'ENOTFOUND',
    'EAI_AGAIN',
  ])('answers unreachable for the network error %s', async (code) => {
    expect(await outcome(nodeError(code))).toBe('unreachable');
  });

  // pg-pool 3.14's two timeouts, by their exact text: neither error carries a code.
  it("answers unreachable when a new connection hits the pool's connectionTimeoutMillis", async () => {
    const timedOut = new Error('Connection terminated due to connection timeout', {
      cause: new Error('Connection terminated unexpectedly'),
    });
    expect(await outcome(timedOut)).toBe('unreachable');
  });

  it("answers unreachable when a wait in a full pool's queue times out", async () => {
    expect(await outcome(new Error('timeout exceeded when trying to connect'))).toBe('unreachable');
  });

  it.each([
    ['a TLS certificate failure', nodeError('CERT_HAS_EXPIRED')],
    ['a self-signed certificate', nodeError('DEPTH_ZERO_SELF_SIGNED_CERT')],
    ['a server without TLS', new Error('The server does not support SSL connections')],
    ['a connection closed during start-up', new Error('Connection terminated unexpectedly')],
    ['a broken pipe', nodeError('EPIPE')],
    ['a failed password', serverError('28P01')],
    ['a missing database', serverError('3D000')],
    ['a server error shaped like a network code', serverError('ECONN')],
  ])('throws %s as it is', async (_, error) => {
    expect(await outcome(error)).toBe(error);
  });
});

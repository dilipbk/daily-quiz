import { defineEndpoint, idSchema, problemSchema, queryIntegerSchema } from '@repo/contracts';
import type { Problem } from '@repo/contracts';
import type { Hono } from 'hono';
import { expect } from 'vitest';
import * as z from 'zod';
import { buildApp } from '../src/app.ts';
import type { ApiEnv, AppDeps } from '../src/app.ts';
import { nobody } from '../src/http/access.ts';
import type { Handlers } from '../src/http/route.ts';
import { silentLogger } from '../src/observability/log.ts';
import { noReporter } from '../src/observability/reporter.ts';
import type { ErrorContext, ErrorReporter } from '../src/observability/reporter.ts';
import { createMemoryStore } from '../src/rate-limit/store.ts';

// A small registry for the pipeline's tests, made the way `contracts` makes the real one, so the
// pipeline can be exercised before the real endpoints have handlers.

const thingSchema = z.object({ thingId: idSchema, name: z.string() });

export const testRegistry = {
  getThing: defineEndpoint({
    id: 'things.get',
    area: 'content',
    method: 'GET',
    path: '/things/:thingId',
    access: 'public',
    summary: 'A public GET with path parameters and a query.',
    params: z.strictObject({ thingId: idSchema }),
    query: z.strictObject({
      limit: queryIntegerSchema(1, 50).optional(),
      sort: z.enum(['new', 'old']).optional(),
    }),
    body: null,
    idempotencyKey: false,
    caching: 'none',
    success: { status: 200, body: thingSchema },
    errors: [],
  }),
  createThing: defineEndpoint({
    id: 'things.create',
    area: 'content',
    method: 'POST',
    path: '/things',
    access: 'public',
    summary: 'A public POST with a body.',
    params: null,
    query: null,
    body: z.strictObject({
      name: z.string().min(1).max(40),
      count: z.int().min(0).max(10).optional(),
      tags: z.array(z.string().max(20)).max(10).optional(),
      size: z.strictObject({ width: z.int(), height: z.int() }).optional(),
    }),
    idempotencyKey: false,
    caching: 'none',
    success: { status: 201, body: thingSchema },
    errors: [],
  }),
  completeThing: defineEndpoint({
    id: 'things.complete',
    area: 'content',
    method: 'POST',
    path: '/things/:thingId/complete',
    access: 'public',
    summary: 'A POST that needs an Idempotency-Key.',
    params: z.strictObject({ thingId: idSchema }),
    query: null,
    body: z.strictObject({ score: z.int().min(0).max(100) }),
    idempotencyKey: true,
    caching: 'none',
    success: { status: 200, body: z.object({ thingId: idSchema, score: z.int() }) },
    errors: [],
  }),
  getOwnThing: defineEndpoint({
    id: 'things.own',
    area: 'progress',
    method: 'GET',
    path: '/me/thing',
    access: 'player',
    summary: 'A player GET.',
    params: null,
    query: null,
    body: null,
    idempotencyKey: false,
    caching: 'none',
    success: { status: 200, body: thingSchema },
    errors: [],
  }),
  getStaffThing: defineEndpoint({
    id: 'things.staff',
    area: 'content',
    method: 'GET',
    path: '/staff/thing',
    access: 'admin',
    summary: 'An admin GET.',
    params: null,
    query: null,
    body: null,
    idempotencyKey: false,
    caching: 'none',
    success: { status: 200, body: thingSchema },
    errors: [],
  }),
  markThing: defineEndpoint({
    id: 'things.mark',
    area: 'content',
    method: 'PUT',
    path: '/things/:thingId/mark',
    access: 'public',
    summary: 'A PUT that answers 204.',
    params: z.strictObject({ thingId: idSchema }),
    query: null,
    body: null,
    idempotencyKey: false,
    caching: 'none',
    success: { status: 204, body: null },
    errors: [],
  }),
} as const;

export type TestRegistry = typeof testRegistry;

/** 2026-12-09T12:00:00Z: the clock every test app starts at. */
export const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

/**
 * Every dependency of the app: a fixed clock, nothing logged or reported, nobody calling, and a
 * rate limit store of its own, keyed on the socket's address.
 */
export function testDeps(deps: Partial<AppDeps> = {}): AppDeps {
  return {
    now: () => NOW,
    logger: silentLogger,
    reporter: noReporter,
    resolvePrincipal: nobody,
    rateLimitStore: createMemoryStore(),
    clientIpHeader: undefined,
    ...deps,
  };
}

/** What a reporter was given. */
export interface Reported {
  readonly error: unknown;
  readonly context: ErrorContext;
}

/** A reporter that keeps every error it is given, with its context. */
export function recordingReporter(): ErrorReporter & { readonly reported: Reported[] } {
  const reported: Reported[] = [];
  return {
    enabled: true,
    reported,
    report: (error, context) => {
      reported.push({ error, context });
    },
    close: () => Promise.resolve(),
  };
}

/** The pipeline over the test registry, with `testDeps`. */
export function testApp(
  handlers: Handlers<TestRegistry>,
  deps: Partial<AppDeps> = {},
): Hono<ApiEnv> {
  return buildApp(testDeps(deps), testRegistry, handlers);
}

/** Asserts a response is a problem with the contract's media type, and returns it parsed. */
export async function problemIn(response: Response): Promise<Problem> {
  expect(response.headers.get('content-type')).toMatch(/^application\/problem\+json/);
  return problemSchema.parse(await response.json());
}

/**
 * A request body that records how much of it was pulled and whether it was cancelled. It hands
 * out a chunk only when asked (`highWaterMark: 0`), so `pulledBytes` is what the server read.
 */
export function trackedBody(totalBytes: number, chunkBytes = 1024) {
  const state = { pulledBytes: 0, cancelled: false };
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        const size = Math.min(chunkBytes, totalBytes - state.pulledBytes);
        if (size <= 0) {
          controller.close();
          return;
        }
        state.pulledBytes += size;
        controller.enqueue(new Uint8Array(size).fill(0x20));
      },
      cancel() {
        state.cancelled = true;
      },
    },
    { highWaterMark: 0 },
  );
  return { stream, state };
}

/** A JSON POST whose body is a stream, so the request has no `Content-Length` unless given one. */
export function streamedRequest(
  path: string,
  stream: ReadableStream<Uint8Array>,
  headers: Record<string, string> = {},
): Request {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: stream,
    duplex: 'half',
  });
}

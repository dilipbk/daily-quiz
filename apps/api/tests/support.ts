import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { gunzipSync } from 'node:zlib';
import { defineEndpoint, idSchema, problemSchema, queryIntegerSchema } from '@repo/contracts';
import type { GuestResponse, Problem } from '@repo/contracts';
import { DrizzleQueryError } from 'drizzle-orm';
import type { Hono } from 'hono';
import { DatabaseError } from 'pg';
import { expect } from 'vitest';
import * as z from 'zod';
import { buildApp, defaultDeps } from '../src/app.ts';
import type { ApiEnv, AppDeps } from '../src/app.ts';
import type { Handlers } from '../src/http/route.ts';
import type { LogFields, Logger } from '../src/observability/log.ts';
import type { CrashOrigin, ErrorContext, ErrorReporter } from '../src/observability/reporter.ts';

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
 * The app's own defaults (nothing logged or reported, nobody calling, and a rate limit store of
 * its own, keyed on the socket's address) on clocks that stand still, with `deps` over them.
 */
export function testDeps(deps: Partial<AppDeps> = {}): AppDeps {
  return { ...defaultDeps(), now: () => NOW, monotonicNow: () => 0, ...deps };
}

/** A line a logger was given. */
export interface Logged {
  readonly level: 'info' | 'warn' | 'error';
  readonly msg: string;
  readonly fields: LogFields | undefined;
}

/** A logger that keeps every line it is given. */
export function recordingLogger(): Logger & { readonly logged: Logged[] } {
  const logged: Logged[] = [];
  return {
    logged,
    info: (msg, fields) => {
      logged.push({ level: 'info', msg, fields });
    },
    warn: (msg, fields) => {
      logged.push({ level: 'warn', msg, fields });
    },
    error: (msg, fields) => {
      logged.push({ level: 'error', msg, fields });
    },
  };
}

/** What a reporter was given. */
export interface Reported {
  readonly error: unknown;
  readonly context: ErrorContext;
}

/** A crash a reporter was given. */
export interface ReportedCrash {
  readonly thrown: unknown;
  readonly origin: CrashOrigin;
}

/** A reporter that keeps every error it is given, with its context, and every crash. */
export function recordingReporter(): ErrorReporter & {
  readonly reported: Reported[];
  readonly crashes: ReportedCrash[];
} {
  const reported: Reported[] = [];
  const crashes: ReportedCrash[] = [];
  return {
    enabled: true,
    reported,
    crashes,
    report: (error, context) => {
      reported.push({ error, context });
    },
    reportCrash: (thrown, origin) => {
      crashes.push({ thrown, origin });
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

/** A frame of a Sentry event, as it is sent. */
export interface SentFrame {
  readonly function?: string;
  readonly filename?: string;
  readonly lineno?: number;
}

/** A Sentry event, as it is sent. */
export interface SentEvent {
  readonly level?: string;
  readonly release?: string;
  readonly environment?: string;
  readonly tags?: Record<string, string>;
  readonly exception?: {
    readonly values?: readonly {
      readonly type?: string;
      readonly value?: string;
      readonly mechanism?: { readonly type?: string; readonly handled?: boolean };
      readonly stacktrace?: { readonly frames?: readonly SentFrame[] };
    }[];
  };
  readonly contexts?: unknown;
  readonly request?: unknown;
  readonly user?: unknown;
  readonly server_name?: unknown;
  readonly extra?: unknown;
}

interface Item {
  readonly type: string;
  readonly payload: SentEvent;
}

/** Every item of every envelope: JSON lines, an envelope header, then header-payload pairs. */
export function itemsOf(envelopes: readonly string[]): Item[] {
  return envelopes.flatMap((envelope) => {
    const [, ...lines] = envelope
      .split('\n')
      .filter((line) => line !== '')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const items: Item[] = [];
    for (let index = 0; index < lines.length; index += 2) {
      items.push({
        type: String(lines[index]?.type),
        payload: lines[index + 1] ?? {},
      });
    }
    return items;
  });
}

export function eventsOf(envelopes: readonly string[]): SentEvent[] {
  return itemsOf(envelopes)
    .filter(({ type }) => type === 'event')
    .map(({ payload }) => payload);
}

/** An HTTP server that keeps what the Sentry SDK's own transport posts to it. */
export async function envelopeSink() {
  const envelopes: string[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    request.on('end', () => {
      const body = Buffer.concat(chunks);
      const gzipped = request.headers['content-encoding'] === 'gzip';
      envelopes.push((gzipped ? gunzipSync(body) : body).toString('utf8'));
      response.writeHead(200).end();
    });
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return {
    envelopes,
    dsn: `http://public@127.0.0.1:${String(port)}/1`,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  };
}

/**
 * A unique violation as it reaches the API: pg's `DatabaseError` with every field the protocol
 * carries, wrapped by Drizzle in a `DrizzleQueryError` whose message holds the SQL and its
 * parameters. `marker` is in every field that may not be logged (ADR 0099); the real error's shape
 * is checked against Postgres in `db-errors.db.test.ts`.
 */
export function uniqueViolation(marker: string): DrizzleQueryError {
  const error = new DatabaseError(`duplicate key value violates "${marker}"`, 0, 'error');
  Object.assign(error, {
    severity: 'ERROR',
    code: '23505',
    detail: `Key (email)=(${marker}) already exists.`,
    hint: marker,
    position: '12',
    internalPosition: '3',
    internalQuery: `SELECT '${marker}'`,
    where: `PL/pgSQL function ${marker}() line 1`,
    schema: 'public',
    table: 'players',
    column: 'email',
    dataType: 'text',
    constraint: 'players_email_key',
    file: 'nbtinsert.c',
    line: '666',
    routine: '_bt_check_unique',
  });
  return new DrizzleQueryError(
    `insert into "players" ("email") values ($1) -- ${marker}`,
    [marker],
    error,
  );
}

/** A new guest of `app`: its player id and the headers that sign it in. */
export async function guestOf(app: Hono<ApiEnv>) {
  const response = await app.request('/auth/guest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceId: randomUUID(),
      deviceSecret: randomBytes(32).toString('base64url'),
    }),
  });
  expect(response.status).toBe(200);
  const { playerId, session } = (await response.json()) as GuestResponse;
  return { playerId, headers: { Authorization: `Bearer ${session.token}` } };
}
export type Guest = Awaited<ReturnType<typeof guestOf>>;

import { connect } from 'node:net';
import { defineEndpoint, endpointList, idSchema, problemSchema } from '@repo/contracts';
import type { Access } from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import * as z from 'zod';
import { buildApp, createApp } from '../src/app.ts';
import type { AppDeps } from '../src/app.ts';
import { nobody, refusalFor } from '../src/http/access.ts';
import type { Principal, ResolvePrincipal } from '../src/http/access.ts';
import type { Handlers } from '../src/http/route.ts';
import { createLogger } from '../src/observability/log.ts';
import { limitFor } from '../src/rate-limit/policy.ts';
import { startServer } from '../src/server.ts';
import {
  NOW,
  problemIn,
  recordingReporter,
  streamedRequest,
  testDeps,
  trackedBody,
} from './support.ts';

const player: Principal = { kind: 'player', playerId: 'player_0001' };
const admin: Principal = {
  kind: 'admin',
  handle: 'ada',
  role: 'reviewer',
  expiresAtMs: 0,
  sessionKey: '',
};

type Refusal = 'unauthenticated' | 'forbidden' | null;

/** D3's table: each access level, called by nobody, a player and an admin. */
const table: readonly (readonly [Access, Principal | null, Refusal])[] = [
  ['public', null, null],
  ['public', player, null],
  ['public', admin, null],
  ['player', null, 'unauthenticated'],
  ['player', player, null],
  ['player', admin, 'unauthenticated'],
  ['admin', null, 'unauthenticated'],
  ['admin', player, 'forbidden'],
  ['admin', admin, null],
];

const statusOf = { unauthenticated: 401, forbidden: 403 } as const;

function who(principal: Principal | null): string {
  return principal === null ? 'nobody' : principal.kind;
}

const noteSchema = z.object({ noteId: idSchema, text: z.string() });

/** A POST with a body, at one access level: the body is what a refusal must never read. */
function noteEndpoint(id: string, path: `/${string}`, access: Access) {
  return defineEndpoint({
    id,
    area: 'progress',
    method: 'POST',
    path,
    access,
    summary: `A ${access} POST with a body.`,
    params: null,
    query: null,
    body: z.strictObject({ text: z.string().max(40) }),
    idempotencyKey: false,
    caching: 'none',
    success: { status: 200, body: noteSchema },
    errors: [],
  });
}

const accessRegistry = {
  openNote: noteEndpoint('notes.open', '/notes/open', 'public'),
  ownNote: noteEndpoint('notes.own', '/notes/own', 'player'),
  staffNote: noteEndpoint('notes.staff', '/notes/staff', 'admin'),
} as const;

const pathOf: Readonly<Record<Access, string>> = {
  public: '/notes/open',
  player: '/notes/own',
  admin: '/notes/staff',
};

/** The pipeline over `accessRegistry`, with handlers that record who reached them. */
function accessApp(resolvePrincipal: ResolvePrincipal, deps: Partial<AppDeps> = {}) {
  const calls: { endpoint: string; principal: Principal | null }[] = [];
  const handlers: Handlers<typeof accessRegistry> = {
    openNote: (input) => {
      calls.push({ endpoint: 'notes.open', principal: input.principal });
      return { body: { noteId: 'note_1', text: input.body.text } };
    },
    ownNote: (input) => {
      calls.push({ endpoint: 'notes.own', principal: input.principal });
      return { body: { noteId: 'note_2', text: input.body.text } };
    },
    staffNote: (input) => {
      calls.push({ endpoint: 'notes.staff', principal: input.principal });
      return { body: { noteId: 'note_3', text: input.body.text } };
    },
  };
  const app = buildApp(testDeps({ resolvePrincipal, ...deps }), accessRegistry, handlers);
  return { app, calls };
}

/** A resolver that answers `principal` to every request. */
function always(principal: Principal | null): ResolvePrincipal {
  return () => Promise.resolve(principal);
}

function postNote(app: ReturnType<typeof accessApp>['app'], path: string) {
  return app.request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'hello' }),
  });
}

// Access levels come from the registry; who is calling comes from one seam (ADR 0085, D3).
describe('refusalFor', () => {
  it("answers D3's table: each level for nobody, a player and an admin", () => {
    for (const [access, principal, refusal] of table) {
      expect(refusalFor(access, principal), `${access} for ${who(principal)}`).toBe(refusal);
    }
  });

  it('a principal of a kind the code does not know passes only a public endpoint', () => {
    const stranger = { kind: 'guest', guestId: 'guest_0001' } as unknown as Principal;

    expect(refusalFor('public', stranger)).toBeNull();
    expect(refusalFor('player', stranger)).toBe('unauthenticated');
    expect(refusalFor('admin', stranger)).toBe('forbidden');
  });

  it('nobody answers null, whatever the request carries', async () => {
    const request = new Request('http://localhost/me', {
      headers: { Authorization: 'Bearer forged', Cookie: 'session=forged', 'X-Player-Id': '1' },
    });

    expect(await nobody(request)).toBeNull();
  });

  it("an access value the code doesn't know is refused for everyone, and mounting such an endpoint throws", () => {
    for (const unknown of ['staff', 'Public', 'public ', '', '__proto__', 'toString']) {
      const access = unknown as Access;
      for (const principal of [null, player, admin]) {
        expect(refusalFor(access, principal), `${unknown} for ${who(principal)}`).not.toBeNull();
      }

      const odd = { oddNote: noteEndpoint('notes.odd', '/notes/odd', access) };
      expect(() => buildApp(testDeps(), odd, {}), unknown).toThrow(/notes\.odd/);
    }
  });
});

describe('access through the pipeline', () => {
  it("answers D3's table by status and code", async () => {
    for (const [access, principal, refusal] of table) {
      const { app } = accessApp(always(principal));
      const cell = `${access} for ${who(principal)}`;

      const response = await postNote(app, pathOf[access]);

      if (refusal === null) {
        expect(response.status, cell).toBe(200);
        continue;
      }
      expect(response.status, cell).toBe(statusOf[refusal]);
      expect(response.headers.get('www-authenticate'), cell).toBe(
        refusal === 'unauthenticated' ? 'Bearer' : null,
      );
      expect(response.headers.get('cache-control'), cell).toBe('no-store');
      expect((await problemIn(response)).code, cell).toBe(refusal);
    }
  });

  it('a refused request never reaches its handler', async () => {
    for (const [access, principal, refusal] of table) {
      const { app, calls } = accessApp(always(principal));
      const cell = `${access} for ${who(principal)}`;

      await postNote(app, pathOf[access]);

      if (refusal === null) {
        // An allowed request reaches its handler once, with the principal the resolver gave.
        expect(calls, cell).toHaveLength(1);
        expect(calls[0]?.principal, cell).toEqual(principal);
      } else {
        expect(calls, cell).toEqual([]);
      }
    }
  });

  it("a refused request's body is never read", async () => {
    for (const [access, principal, refusal] of table) {
      if (refusal === null) continue;
      const { app, calls } = accessApp(always(principal));
      const cell = `${access} for ${who(principal)}`;
      // A chunked body with no Content-Length: only reading it could find out how long it is.
      const { stream, state } = trackedBody(1024 * 1024);

      const response = await app.request(streamedRequest(pathOf[access], stream));

      expect(response.status, cell).toBe(statusOf[refusal]);
      expect(state.pulledBytes, cell).toBe(0);
      expect(calls, cell).toEqual([]);
    }

    // Past the rate limit, on a route its caller may otherwise call: 429, and no byte is read.
    const limited = accessApp(always(null));
    const { max } = limitFor('notes.open', 'address');
    for (let index = 0; index < max; index += 1) await postNote(limited.app, pathOf.public);
    const { stream, state } = trackedBody(1024 * 1024);

    const response = await limited.app.request(streamedRequest(pathOf.public, stream));

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toMatch(/^[1-9]\d*$/);
    expect(state.pulledBytes).toBe(0);
    expect(limited.calls).toHaveLength(max);
  });

  it('an oversized Content-Length to a refused route answers its refusal, not 413 (ADR 0085)', async () => {
    for (const [access, principal, refusal] of table) {
      if (refusal === null) continue;
      const { app, calls } = accessApp(always(principal));
      const cell = `${access} for ${who(principal)}`;
      const { stream, state } = trackedBody(70_000);

      const response = await app.request(
        streamedRequest(pathOf[access], stream, { 'Content-Length': '65537' }),
      );

      expect(response.status, cell).toBe(statusOf[refusal]);
      expect((await problemIn(response)).code, cell).toBe(refusal);
      expect(state.pulledBytes, cell).toBe(0);
      expect(calls, cell).toEqual([]);
    }
  });

  it('the resolver is shown the URL, method and headers, and never the body', async () => {
    const shown: unknown[] = [];
    // A resolver that tries to read the body before its caller is counted and allowed.
    const peeking =
      (principal: Principal | null): ResolvePrincipal =>
      async (request) => {
        shown.push({
          method: request.method,
          url: request.url,
          authorization: request.headers.get('authorization'),
          cookie: request.headers.get('cookie'),
          body: request.body,
          text: await request.text(),
        });
        return principal;
      };
    const credentials = { Authorization: 'Bearer forged', Cookie: 'session=forged' };
    const refused = accessApp(peeking(null));
    const allowed = accessApp(peeking(player));
    const { stream, state } = trackedBody(1024);

    const refusal = await refused.app.request(
      streamedRequest('/notes/own?page=2', stream, credentials),
    );
    const answer = await allowed.app.request('/notes/own', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...credentials },
      body: JSON.stringify({ text: 'hello' }),
    });

    const view = { authorization: 'Bearer forged', cookie: 'session=forged', body: null, text: '' };
    expect(shown).toEqual([
      { method: 'POST', url: 'http://localhost/notes/own?page=2', ...view },
      { method: 'POST', url: 'http://localhost/notes/own', ...view },
    ]);
    // Refused: the real body stays unpulled. Allowed: the handler still reads all of it.
    expect(refusal.status).toBe(401);
    expect(state.pulledBytes).toBe(0);
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ noteId: 'note_2', text: 'hello' });
  });

  it('a resolver that throws answers 500 and the handler does not run', async () => {
    const failures: ResolvePrincipal[] = [
      () => Promise.reject(new Error('session store down: do-not-leak')),
      () => {
        throw new TypeError('bad cookie: do-not-leak');
      },
    ];
    for (const resolvePrincipal of failures) {
      for (const access of ['public', 'player', 'admin'] as const) {
        const reporter = recordingReporter();
        const { app, calls } = accessApp(resolvePrincipal, { reporter });
        const { stream, state } = trackedBody(1024);

        const response = await app.request(streamedRequest(pathOf[access], stream));

        expect(response.status, access).toBe(500);
        expect(await response.clone().text()).not.toContain('do-not-leak');
        expect((await problemIn(response)).code).toBe('internal_error');
        expect(calls, access).toEqual([]);
        expect(state.pulledBytes, access).toBe(0);
        expect(reporter.reported, access).toHaveLength(1);
      }
    }
  });

  it('a resolver that throws is counted by address: past the limit the answer is 429, and reports stop', async () => {
    const reporter = recordingReporter();
    const { app, calls } = accessApp(() => Promise.reject(new Error('bad cookie')), { reporter });
    const { max } = limitFor('notes.open', 'address');

    const statuses: number[] = [];
    for (let index = 0; index < max; index += 1) {
      statuses.push((await postNote(app, pathOf.public)).status);
    }
    const refused = await postNote(app, pathOf.public);

    expect(statuses).toEqual(Array<number>(max).fill(500));
    expect(refused.status).toBe(429);
    expect(refused.headers.get('retry-after')).toBe('60');
    expect((await problemIn(refused)).code).toBe('rate_limited');
    expect(reporter.reported).toHaveLength(max);
    expect(calls).toEqual([]);
  });

  it("a player's response is private, no-store (ADR 0060)", async () => {
    const { app } = accessApp(always(player));

    const response = await postNote(app, pathOf.player);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    // Every per-player endpoint of the registry is cached `none`, so each answers the same way.
    const personal = endpointList.filter((endpoint) => endpoint.access !== 'public');
    expect(personal.map((endpoint) => [endpoint.id, endpoint.caching])).toEqual(
      personal.map((endpoint) => [endpoint.id, 'none']),
    );
  });
});

/** Sends `text` on a raw connection and resolves with everything the server sent back. */
function exchange(port: number, text: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect({ port, host: '127.0.0.1' });
    let received = '';
    socket.setEncoding('latin1');
    socket.on('data', (chunk: string) => (received += chunk));
    socket.once('error', reject);
    socket.once('close', () => {
      resolve(received);
    });
    socket.write(text);
  });
}

// RFC 9110 §4.2.4: a target URI never carries userinfo. Only a raw socket can send one: `Request`
// refuses to be built from such a URL, so `app.request` can't.
describe('a request target with a user name and password', () => {
  it('over a real socket, it is counted and refused: 400 up to the address limit, then 429, never reported', async () => {
    const reporter = recordingReporter();
    const levels: string[] = [];
    const seen: string[] = [];
    const app = createApp({
      commit: 'abc1234',
      now: () => NOW,
      reporter,
      logger: createLogger(
        (line) => levels.push((JSON.parse(line) as { level: string }).level),
        () => NOW,
      ),
      resolvePrincipal: (request) => {
        seen.push(request.url);
        return Promise.resolve(null);
      },
    });
    const server = await startServer(app.fetch, { port: 0, hostname: '127.0.0.1' });
    const { max } = limitFor('config.get', 'address');

    try {
      const head = 'GET http://user:secret@localhost/config HTTP/1.1\r\nHost: localhost\r\n';
      const received = await exchange(
        server.port,
        `${head}\r\n`.repeat(max) + `${head}Connection: close\r\n\r\n`,
      );

      const statuses = received.match(/HTTP\/1\.1 \d+/g) ?? [];
      expect(statuses).toEqual([...Array<string>(max).fill('HTTP/1.1 400'), 'HTTP/1.1 429']);
      expect(received.match(/"code":"\w+"/g)).toEqual([
        ...Array<string>(max).fill('"code":"invalid_request"'),
        '"code":"rate_limited"',
      ]);
      expect(received.match(/^retry-after: \d+/gim)).toEqual(['retry-after: 60']);
      expect(received).not.toContain('secret');
      // The resolver is shown the target without its user name and password.
      expect(new Set(seen)).toEqual(new Set(['http://localhost/config']));
      expect(reporter.reported).toEqual([]);
      expect(levels).toEqual(Array<string>(max + 1).fill('info'));
    } finally {
      await server.stop(0);
    }
  });
});

// @hono/node-server passes a target on unparsed when its Host is made of letters, digits, dots
// and hyphens, and the URL parser still refuses these: a Host that isn't valid is a bad request
// (RFC 9112 §3.2), never a fault. Only a raw socket sends a Host as it is.
const unparseableHosts = ['256.1.1.1', 'a.1.', '09', '1.2.3.4.5', 'a.999:8080'];

/** The real app on a real socket, recording its reports and the level of each log line. */
async function recordedServer() {
  const reporter = recordingReporter();
  const levels: string[] = [];
  const app = createApp({
    commit: 'abc1234',
    now: () => NOW,
    reporter,
    logger: createLogger(
      (line) => levels.push((JSON.parse(line) as { level: string }).level),
      () => NOW,
    ),
  });
  const server = await startServer(app.fetch, { port: 0, hostname: '127.0.0.1' });
  return { server, reporter, levels };
}

describe('a request whose Host leaves its target unparseable', () => {
  it.each(['/config', '/me', '/nothing-here', '/openapi.json'])(
    'GET %s answers 400 invalid_request with its request id, logged at info and never reported, for each such Host',
    async (path) => {
      const { server, reporter, levels } = await recordedServer();

      try {
        for (const host of unparseableHosts) {
          const received = await exchange(
            server.port,
            `GET ${path} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`,
          );
          const [head = '', body = ''] = received.split('\r\n\r\n');
          const requestId = /^x-request-id: (\S+)$/im.exec(head)?.[1];

          expect(head, host).toMatch(/^HTTP\/1\.1 400 /);
          expect(head, host).toMatch(/^content-type: application\/problem\+json/im);
          expect(requestId, host).toMatch(/^req_[0-9a-f]{32}$/);
          expect(problemSchema.parse(JSON.parse(body)), host).toMatchObject({
            status: 400,
            code: 'invalid_request',
            requestId,
          });
        }
        expect(reporter.reported).toEqual([]);
        expect(levels).toEqual(Array<string>(unparseableHosts.length).fill('info'));
      } finally {
        await server.stop(0);
      }
    },
  );

  it.each(['/config', '/me', '/nothing-here', '/openapi.json'])(
    "GET %s with such a Host is counted by the caller's address: 400 up to the limit, then 429",
    async (path) => {
      const { server, reporter } = await recordedServer();
      const { max } = limitFor('config.get', 'address');

      try {
        const head = `GET ${path} HTTP/1.1\r\nHost: 256.1.1.1\r\n`;
        const received = await exchange(
          server.port,
          `${head}\r\n`.repeat(max) + `${head}Connection: close\r\n\r\n`,
        );

        expect(received.match(/HTTP\/1\.1 \d+/g)).toEqual([
          ...Array<string>(max).fill('HTTP/1.1 400'),
          'HTTP/1.1 429',
        ]);
        expect(received.match(/^retry-after: \d+/gim)).toEqual(['retry-after: 60']);
        expect(reporter.reported).toEqual([]);
      } finally {
        await server.stop(0);
      }
    },
  );
});

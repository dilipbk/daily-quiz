import { defineEndpoint, idSchema } from '@repo/contracts';
import type { Caching } from '@repo/contracts';
import type { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import * as z from 'zod';
import { buildApp } from '../src/app.ts';
import type { ApiEnv, AppDeps } from '../src/app.ts';
import { etagHeader, matchesIfNoneMatch } from '../src/http/etag.ts';
import type { Handlers } from '../src/http/route.ts';
import { noReporter } from '../src/observability/reporter.ts';
import type { ErrorReporter } from '../src/observability/reporter.ts';
import { problemIn, testDeps } from './support.ts';

const TAG = 'cfg-0123456789abcdef0123456789abcdef';

const releaseSchema = z.object({ releaseId: idSchema, notes: z.string() });

function cachedGet(id: string, path: `/${string}`, caching: Caching) {
  return defineEndpoint({
    id,
    area: 'content',
    method: 'GET',
    path,
    access: 'public',
    summary: `A GET cached by ${caching}.`,
    params: null,
    query: null,
    body: null,
    idempotencyKey: false,
    caching,
    success: { status: 200, body: releaseSchema },
    errors: [],
  });
}

// One GET for each caching rule, and a write whose answer carries an ETag.
const cachingRegistry = {
  getPlain: cachedGet('releases.plain', '/plain', 'none'),
  getCurrent: cachedGet('releases.current', '/current', 'etag'),
  getRelease: defineEndpoint({
    ...cachedGet('releases.get', '/releases/:releaseId', 'immutable'),
    params: z.strictObject({ releaseId: idSchema }),
  }),
  touchCurrent: defineEndpoint({
    ...cachedGet('releases.touch', '/current/touch', 'etag'),
    method: 'POST',
  }),
} as const;

const release = { releaseId: 'rel_1', notes: 'The first release.' };

function cachingApp(
  handlers: Handlers<typeof cachingRegistry>,
  deps: Partial<AppDeps> = {},
): Hono<ApiEnv> {
  return buildApp(testDeps(deps), cachingRegistry, handlers);
}

function recordingReporter() {
  const reported: unknown[] = [];
  const reporter: ErrorReporter = {
    ...noReporter,
    report: (error) => {
      reported.push(error);
    },
  };
  return { reporter, reported };
}

describe('etagHeader', () => {
  it('quotes a tag, with W/ when weak, and refuses one it cannot quote', () => {
    expect(etagHeader(TAG, 'weak')).toBe(`W/"${TAG}"`);
    expect(etagHeader(TAG, 'strong')).toBe(`"${TAG}"`);
    for (const bad of ['', 'a"b', 'a b', 'a\tb', 'café', 'a\u007f', 'a\nb']) {
      expect(() => etagHeader(bad, 'weak'), JSON.stringify(bad)).toThrow();
    }
  });
});

// Weak comparison, as If-None-Match requires (RFC 9110 §13.1.2, §8.8.3.2).
describe('matchesIfNoneMatch', () => {
  it('matches the same tag, weak or strong on either side', () => {
    for (const header of [etagHeader(TAG, 'weak'), etagHeader(TAG, 'strong')]) {
      expect(matchesIfNoneMatch(header, TAG), header).toBe(true);
    }
  });

  it('matches one of a list', () => {
    const lists = [
      `"a", W/"${TAG}", "b"`,
      `W/"a",W/"${TAG}"`, // no space after the comma
      `"a",\t , W/"${TAG}"`, // an empty element, which a list may hold (RFC 9110 §5.6.1)
      `"a,b", "${TAG}"`, // a comma inside a tag is part of it
      `"", "${TAG}"`, // an empty tag is still a tag
    ];
    for (const header of lists) expect(matchesIfNoneMatch(header, TAG), header).toBe(true);
  });

  it('* matches', () => {
    expect(matchesIfNoneMatch('*', TAG)).toBe(true);
    expect(matchesIfNoneMatch(' *\t', TAG)).toBe(true);
  });

  it('undefined, empty, a different tag, an unterminated quote, 8 KB of noise and twenty other tags do not match and do not throw', () => {
    // Starts with a matching tag, then stops being a list: noise is never read as a match.
    const noise = `W/"${TAG}" ${TAG}, "${TAG}\\"*,;\u0001`.repeat(200).slice(0, 8192);
    const binary = Array.from({ length: 8192 }, (_, i) => String.fromCharCode((i * 37) % 256)).join(
      '',
    );
    const twenty = Array.from({ length: 20 }, (_, i) => `W/"cfg-${String(i)}"`).join(', ');
    const headers = [
      undefined,
      '',
      ' ',
      ',',
      '"other"',
      'W/"other"',
      `"${TAG}-old"`,
      `"${TAG.slice(0, -1)}"`,
      `"${TAG}`, // unterminated
      `W/"${TAG}`,
      `"other", "${TAG}`,
      `"${TAG}"x`,
      TAG, // not quoted
      `w/"${TAG}"`, // W/ is case-sensitive
      `W/ "${TAG}"`,
      `"${TAG} "`, // a space is not a tag character
      `"${TAG}" "${TAG}"`, // no comma between them
      `*, "${TAG}"`, // * stands alone
      '**',
      `*${' '.repeat(8190)}x`, // a run of spaces inside a value
      noise,
      binary,
      twenty,
      `${twenty}, "${TAG}`,
    ];
    expect(noise).toHaveLength(8192);
    for (const header of headers) {
      expect(matchesIfNoneMatch(header, TAG), JSON.stringify(header?.slice(0, 40))).toBe(false);
    }
  });
});

// Each endpoint's caching rule sets its headers (ADR 0085).
describe('caching headers through the pipeline', () => {
  it('caching none sends private, no-store', async () => {
    // A tag the handler returns anyway is not sent, and If-None-Match is ignored, even *.
    const app = cachingApp({ getPlain: () => ({ body: release, tag: TAG }) });

    const response = await app.request('/plain', { headers: { 'If-None-Match': '*' } });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('etag')).toBeNull();
    expect(await response.json()).toEqual(release);
  });

  it('caching etag sends W/"tag" and no-cache, and 304 with no body and the same ETag to a match', async () => {
    const app = cachingApp({ getCurrent: () => ({ body: release, tag: TAG }) });

    const first = await app.request('/current');

    expect(first.status).toBe(200);
    expect(first.headers.get('etag')).toBe(`W/"${TAG}"`);
    expect(first.headers.get('cache-control')).toBe('no-cache');
    expect(await first.json()).toEqual(release);

    // The header echoed, built from the version, in a list, or *.
    for (const ifNoneMatch of [`W/"${TAG}"`, `"${TAG}"`, `"cfg-old", W/"${TAG}"`, '*']) {
      const again = await app.request('/current', { headers: { 'If-None-Match': ifNoneMatch } });

      expect(again.status, ifNoneMatch).toBe(304);
      expect(again.headers.get('etag')).toBe(`W/"${TAG}"`);
      expect(again.headers.get('cache-control')).toBe('no-cache');
      expect(again.headers.get('content-type')).toBeNull();
      expect(again.headers.get('x-request-id')).toMatch(/^req_[0-9a-f]{32}$/);
      expect(await again.text()).toBe('');
    }

    const stale = await app.request('/current', { headers: { 'If-None-Match': 'W/"cfg-old"' } });

    expect(stale.status).toBe(200);
    expect(stale.headers.get('etag')).toBe(`W/"${TAG}"`);
    expect(await stale.json()).toEqual(release);
  });

  it('caching immutable sends "tag" and public, max-age=31536000, immutable', async () => {
    const app = cachingApp({
      getRelease: (input) => ({
        body: { ...release, releaseId: input.params.releaseId },
        tag: input.params.releaseId,
      }),
    });

    const first = await app.request('/releases/rel_1');

    expect(first.status).toBe(200);
    expect(first.headers.get('etag')).toBe('"rel_1"');
    expect(first.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await first.json()).toEqual(release);

    // Comparison is weak, so a weak validator matches a strong ETag.
    const again = await app.request('/releases/rel_1', {
      headers: { 'If-None-Match': 'W/"rel_1"' },
    });

    expect(again.status).toBe(304);
    expect(again.headers.get('etag')).toBe('"rel_1"');
    expect(again.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await again.text()).toBe('');
  });

  it('a cached endpoint whose handler returns no tag is a 500', async () => {
    const { reporter, reported } = recordingReporter();
    const app = cachingApp({ getCurrent: () => ({ body: release }) }, { reporter });

    const response = await app.request('/current', { headers: { 'If-None-Match': '*' } });

    expect(response.status).toBe(500);
    expect((await problemIn(response)).code).toBe('internal_error');
    expect(response.headers.get('etag')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(reported).toHaveLength(1);
  });

  it('a tag that cannot be quoted is a 500', async () => {
    const { reporter, reported } = recordingReporter();
    const app = cachingApp({ getRelease: () => ({ body: release, tag: 'v 1' }) }, { reporter });

    const response = await app.request('/releases/rel_1');

    expect(response.status).toBe(500);
    expect((await problemIn(response)).code).toBe('internal_error');
    expect(response.headers.get('etag')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(reported).toHaveLength(1);
  });

  it('HEAD answers the headers without a body', async () => {
    const calls: string[] = [];
    const app = cachingApp({
      getPlain: () => {
        calls.push('plain');
        return { body: release };
      },
      getCurrent: () => {
        calls.push('current');
        return { body: release, tag: TAG };
      },
    });

    const current = await app.request('/current', { method: 'HEAD' });
    const matched = await app.request('/current', {
      method: 'HEAD',
      headers: { 'If-None-Match': `W/"${TAG}"` },
    });
    const plain = await app.request('/plain', { method: 'HEAD' });

    expect(current.status).toBe(200);
    expect(current.headers.get('etag')).toBe(`W/"${TAG}"`);
    expect(current.headers.get('cache-control')).toBe('no-cache');
    expect(current.headers.get('content-type')).toMatch(/^application\/json/);
    expect(await current.text()).toBe('');
    expect(matched.status).toBe(304);
    expect(matched.headers.get('etag')).toBe(`W/"${TAG}"`);
    expect(await matched.text()).toBe('');
    expect(plain.status).toBe(200);
    expect(plain.headers.get('cache-control')).toBe('private, no-store');
    expect(await plain.text()).toBe('');
    expect(calls).toEqual(['current', 'current', 'plain']);
  });

  it('a write is never answered 304', async () => {
    // RFC 9110 §13.1.2: 304 is for GET and HEAD only.
    const app = cachingApp({ touchCurrent: () => ({ body: release, tag: TAG }) });

    const response = await app.request('/current/touch', {
      method: 'POST',
      headers: { 'If-None-Match': `W/"${TAG}"` },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('etag')).toBe(`W/"${TAG}"`);
    expect(await response.json()).toEqual(release);
  });
});

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints } from '@repo/contracts';
import { configFixture, problemFixtures } from '@repo/contracts/fixtures';

import { fakeTransport } from '../../mocks/fake-transport';
import { memorySecrets } from '../../mocks/memory-secrets';
import { reportError } from '../reporter';
import { createClient } from './client';
import { describeClient } from './client.suite';
import { httpTransport, type Send, type Transport } from './http-transport';

jest.mock('../reporter', () => ({ reportError: jest.fn() }));

const { completeSession, getConfig, getQuiz, listQuizzes } = endpoints;

const json = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init);

/** A client over the HTTP transport, whose `fetch` answers with what the test says. */
function overHttp(...answers: (Response | Error)[]) {
  const fetchMock = jest.fn<Send>();
  for (const answer of answers) {
    if (answer instanceof Error) fetchMock.mockRejectedValueOnce(answer);
    else fetchMock.mockResolvedValueOnce(answer);
  }
  const kept = JSON.stringify({ playerId: 'player-0001', token: 'a-kept-token' });
  const client = createClient({
    transport: httpTransport('https://api.example.com', fetchMock),
    secrets: { ...memorySecrets(), get: () => Promise.resolve(kept) },
  });
  return { client, fetchMock };
}

beforeEach(() => {
  jest.mocked(reportError).mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('a request (ADR 0041)', () => {
  it('fills the path and the query from the input', async () => {
    const { client, fetchMock } = overHttp(json({}), json({}));
    await client.call(getQuiz, { params: { quizId: 'a/b' } }).catch(() => undefined);
    await client
      .call(listQuizzes, { query: { domain: 'science', limit: 20 } })
      .catch(() => undefined);

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `https://api.example.com${getQuiz.path.replace(':quizId', 'a%2Fb')}`,
      `https://api.example.com${listQuizzes.path}?domain=science&limit=20`,
    ]);
  });

  it('an endpoint that needs an Idempotency-Key is refused without one, and sends the one it is given', async () => {
    const { client, fetchMock } = overHttp(json({}));
    const input = { params: { sessionId: 'session-0001' }, body: {} as never };
    await expect(client.call(completeSession, input)).rejects.toMatchObject({
      code: 'idempotency_key_required',
    });
    expect(fetchMock).not.toHaveBeenCalled();

    const idempotencyKey = '0193a1b2-7c3d-7e4f';
    await client.call(completeSession, input, { idempotencyKey }).catch(() => undefined);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(init?.headers).toMatchObject({
      'Idempotency-Key': idempotencyKey,
      Authorization: 'Bearer a-kept-token',
    });
    // SEC-02: the token travels in its header only.
    expect(JSON.stringify([url, init?.body])).not.toContain('a-kept-token');
  });

  it('SEC-02: a redirect is refused, so the device secret goes to no other host', async () => {
    const { client, fetchMock } = overHttp(json(configFixture));
    await client.call(getConfig, {});
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ redirect: 'error' });
  });
});

describe('an answer (ADR 0041)', () => {
  it('callIfChanged fills the path, and sends the ETag', async () => {
    const { client, fetchMock } = overHttp(new Response(null, { status: 304 }));
    const input = { params: { quizId: 'a/b' } };
    await expect(client.callIfChanged(getQuiz, input, '"v1"')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.example.com${getQuiz.path.replace(':quizId', 'a%2Fb')}`,
      expect.objectContaining({ headers: { 'If-None-Match': '"v1"' } }),
    );
  });

  it('a 304 to a request without an ETag is an error', async () => {
    const { client } = overHttp(new Response(null, { status: 304 }));
    await expect(client.callIfChanged(getConfig, {}, undefined)).rejects.toMatchObject({
      code: 'invalid_response',
      status: 304,
    });
  });

  it('a response that fails its schema is invalid_response, reported without its body', async () => {
    const { client } = overHttp(json({ ...configFixture, version: 7, flags: 'private words' }));
    const error: unknown = await client.call(getConfig, {}).catch((reason: unknown) => reason);

    expect(error).toMatchObject({ code: 'invalid_response', status: 200 });
    expect((error as Error).message).toBe('config.get: invalid_response at version, flags');
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith(error);
    expect(JSON.stringify(error) + String(error)).not.toContain('private words');
  });

  it('a page where JSON should be, as a captive portal sends, is not reported', async () => {
    const { client } = overHttp(new Response('<html>Sign in to the Wi-Fi</html>'));
    await expect(client.call(getConfig, {})).rejects.toMatchObject({ code: 'invalid_response' });
    expect(reportError).not.toHaveBeenCalled();
  });

  it("SEC-06: a refusal carries the problem's code and seconds, or the header's", async () => {
    const { client } = overHttp(
      json(problemFixtures.rate_limited, { status: 429 }),
      new Response('Slow down', { status: 429, headers: { 'Retry-After': '12' } }),
      new Response('<html>Bad gateway</html>', { status: 502 }),
    );
    await expect(client.call(getConfig, {})).rejects.toMatchObject({
      code: 'rate_limited',
      status: 429,
      retryAfterSeconds: 30,
      requestId: 'req_01JD6K2Q90',
    });
    await expect(client.call(getConfig, {})).rejects.toMatchObject({
      code: 'rate_limited',
      status: 429,
      retryAfterSeconds: 12,
    });
    await expect(client.call(getConfig, {})).rejects.toMatchObject({
      code: 'invalid_response',
      status: 502,
    });
    expect(reportError).not.toHaveBeenCalled();
  });
});

describe('no answer', () => {
  it('a network failure is network_error, without the words of the failure', async () => {
    const { client } = overHttp(new TypeError('failed with header Bearer abc'));
    const error: unknown = await client.call(getConfig, {}).catch((reason: unknown) => reason);
    expect(error).toMatchObject({ code: 'network_error', message: 'config.get: network_error' });
    expect((error as Error).cause).toBeUndefined();
  });

  it('SEC-06: a request gives up after 10 s, or after the limit its caller sets', async () => {
    jest.useFakeTimers();
    const never: Transport = ({ signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener('abort', () => {
          reject(new Error('Aborted'));
        });
      });
    const client = createClient({ transport: never });
    const codes: unknown[] = [];
    const note = ({ code }: { code: unknown }) => codes.push(code);
    void client.call(getConfig, {}).catch(note);
    void client.callIfChanged(getConfig, {}, undefined, { timeoutMs: 5000 }).catch(note);

    await jest.advanceTimersByTimeAsync(4999);
    expect(codes).toEqual([]);
    await jest.advanceTimersByTimeAsync(1);
    expect(codes).toEqual(['timeout']);
    await jest.advanceTimersByTimeAsync(5000);
    expect(codes).toEqual(['timeout', 'timeout']);
  });

  it("a caller's abort ends the request, and one aborted already is never sent", async () => {
    const client = createClient({ transport: fakeTransport('slowNetwork') });
    const controller = new AbortController();
    const sent = client.call(getConfig, {}, { signal: controller.signal });
    controller.abort();
    await expect(sent).rejects.toMatchObject({ code: 'aborted' });

    const { client: idle, fetchMock } = overHttp();
    await expect(idle.call(getConfig, {}, { signal: controller.signal })).rejects.toMatchObject({
      code: 'aborted',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('§19.6: offline is a network failure', async () => {
    const client = createClient({ transport: fakeTransport('offline') });
    await expect(client.call(getConfig, {})).rejects.toMatchObject({ code: 'network_error' });
  });
});

const fake = fakeTransport();
describeClient('the fake server', () => fake);

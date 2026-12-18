import { describe, expect, it } from 'vitest';
import type { Endpoint } from '../src/endpoint.ts';
import { endpointList, endpoints } from '../src/endpoints.ts';
import { problemSchema } from '../src/errors.ts';
import { createFakeServer, scenarios } from '../src/fake/index.ts';
import type { FakeAnswer, Scenario } from '../src/fake/index.ts';
import { fixtures, guestRequestFixture } from '../src/fixtures/index.ts';

const { authGuest, getConfig, getMe, getProgress, updateMe } = endpoints;

type Answered = Exclude<FakeAnswer, { offline: true }>;

function answered(answer: FakeAnswer): Answered {
  if ('offline' in answer) throw new Error('The fake server is offline.');
  return answer;
}

/** A server in this scenario, and the token of a guest it has just signed in. */
function signedIn(scenario: Scenario, body: unknown = guestRequestFixture) {
  const server = createFakeServer({ scenario });
  const guest = server.handle(authGuest, { body });
  const { data } = authGuest.success.body.safeParse('body' in guest ? guest.body : undefined);
  return { server, token: data?.session.token, playerId: data?.playerId };
}

const bodyFor = (endpoint: Endpoint) =>
  fixtures.find(({ endpoint: id, part }) => id === endpoint.id && part === 'body')?.value;

describe('the fake server (§19.6, ADR 0042)', () => {
  it.each(scenarios)(
    '§19.6: every endpoint of the registry answers in "%s", and each answer parses with its schema',
    (scenario) => {
      const { server, token } = signedIn(scenario);

      for (const endpoint of endpointList) {
        const answer = server.handle(endpoint, { token, body: bodyFor(endpoint) });
        if ('offline' in answer) {
          expect(scenario).toBe('offline');
        } else if (answer.status === endpoint.success.status) {
          const schema = endpoint.success.body;
          if (schema === null) expect(answer.body, endpoint.id).toBeUndefined();
          else expect(schema.safeParse(answer.body).error, endpoint.id).toBeUndefined();
        } else {
          expect(problemSchema.parse(answer.body).status, endpoint.id).toBe(answer.status);
        }
      }
    },
  );

  it('§19.6: "newPlayer" refuses no endpoint', () => {
    const { server, token } = signedIn('newPlayer');
    for (const endpoint of endpointList) {
      const { status } = answered(server.handle(endpoint, { token, body: bodyFor(endpoint) }));
      expect(status, endpoint.id).toBe(endpoint.success.status);
    }
  });

  it.each([
    ['newPlayer', 0, 'inactive'],
    ['hundredDayStreak', 100, undefined],
    ['frozenStreak', undefined, 'frozen'],
  ] as const)('§19.6: "%s" answers with its progress', (scenario, current, status) => {
    const { server, token } = signedIn(scenario);
    const { streak } = getProgress.success.body.parse(
      answered(server.handle(getProgress, { token })).body,
    );

    if (current !== undefined) expect(streak.current).toBe(current);
    if (status !== undefined) expect(streak.status).toBe(status);
  });

  it('§19.6: "offline" answers nothing', () => {
    const server = createFakeServer({ scenario: 'offline' });
    expect(server.handle(getConfig)).toEqual({ offline: true });
  });

  it('§19.6: "slowNetwork" answers inside the 10 s limit, after the 6 s stage', () => {
    const { delayMs } = answered(createFakeServer({ scenario: 'slowNetwork' }).handle(getConfig));
    expect(delayMs).toBeGreaterThan(6000);
    expect(delayMs).toBeLessThan(10_000);
  });

  it.each([
    ['serverErrors', 500, 'internal_error', undefined],
    ['rateLimited', 429, 'rate_limited', 30],
  ] as const)('§19.6: "%s" refuses every request', (scenario, status, code, seconds) => {
    const answer = answered(createFakeServer({ scenario }).handle(getConfig));
    expect(answer).toMatchObject({ status, body: { code } });
    expect(answer.retryAfterSeconds).toBe(seconds);
  });

  it('§19.6: "forcedUpdate" asks for a version no build has, and no other scenario asks for one', () => {
    const minimum = (scenario: Scenario) =>
      getConfig.success.body.parse(answered(createFakeServer({ scenario }).handle(getConfig)).body)
        .minAppVersion;
    expect(minimum('forcedUpdate')).toEqual({ ios: '999.0.0', android: '999.0.0' });
    expect(minimum('newPlayer')).toEqual({ ios: '0.0.0', android: '0.0.0' });
  });

  it('§19.6: "sessionExpired" accepts no token, not even a new one', () => {
    const { server, token } = signedIn('sessionExpired');
    expect(token).toBeDefined();
    expect(server.handle(getMe, { token })).toMatchObject({
      status: 401,
      body: { code: 'unauthenticated' },
    });
  });

  it('ONB-02: a credential finds its own player again, with a new token', () => {
    const { server, token, playerId } = signedIn('newPlayer');
    const again = authGuest.success.body.parse(
      answered(server.handle(authGuest, { body: guestRequestFixture })).body,
    );
    expect(again).toMatchObject({ playerId, isNew: false });
    expect(again.session.token).not.toBe(token);

    const other = { ...guestRequestFixture, deviceId: 'another-device' };
    const stranger = authGuest.success.body.parse(
      answered(server.handle(authGuest, { body: other })).body,
    );
    expect(stranger.playerId).not.toBe(playerId);
  });

  it('SEC-02: a known device with another secret is refused', () => {
    const { server } = signedIn('newPlayer');
    const body = { ...guestRequestFixture, deviceSecret: 'x'.repeat(43) };
    expect(server.handle(authGuest, { body })).toMatchObject({
      status: 401,
      body: { code: 'device_credential_invalid' },
    });
  });

  it('a player endpoint refuses an unknown token, and a missing one', () => {
    const server = createFakeServer();
    for (const token of ['unknown', undefined]) {
      expect(server.handle(getMe, { token })).toMatchObject({ status: 401 });
    }
  });

  it('DLY-02: answers a Global Daily for the date asked, each date its own session', () => {
    const { server, token } = signedIn('newPlayer');
    const sessionOf = (date: string) =>
      endpoints.createSession.success.body.parse(
        answered(
          server.handle(endpoints.createSession, {
            token,
            body: { source: 'global_daily', date },
          }),
        ).body,
      );
    const today = sessionOf('2026-12-18');
    const tomorrow = sessionOf('2026-12-19');
    expect(today).toMatchObject({ source: 'global_daily', date: '2026-12-18', status: 'open' });
    expect(tomorrow).toMatchObject({ date: '2026-12-19' });
    expect(tomorrow.id).not.toBe(today.id);
    expect(sessionOf('2026-12-18').id).toBe(today.id);
  });

  it('remembers the daily goal', () => {
    const { server, token } = signedIn('newPlayer');
    server.handle(updateMe, { token, body: { dailyGoal: 'serious' } });
    expect(server.handle(getMe, { token })).toMatchObject({ body: { dailyGoal: 'serious' } });
  });

  it('refuses a body the contract refuses', () => {
    const server = createFakeServer();
    expect(server.handle(authGuest, { body: { deviceId: 'no-secret' } })).toMatchObject({
      status: 400,
      body: { code: 'invalid_request' },
    });
  });

  it('answers 304 to the ETag it gave, and a scenario changes the ETag', () => {
    const server = createFakeServer();
    const { etag } = answered(server.handle(getConfig));
    expect(etag).toMatch(/^".+"$/);
    expect(server.handle(getConfig, { ifNoneMatch: etag })).toEqual({ status: 304, etag });
    expect(
      createFakeServer({ scenario: 'forcedUpdate' }).handle(getConfig, { ifNoneMatch: etag }),
    ).toMatchObject({ status: 200 });
  });
});

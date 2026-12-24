import { addDays, parseLocalDate, playerTypeOf } from '@repo/game-rules';
import { describe, expect, it } from 'vitest';
import type { Endpoint } from '../src/endpoint.ts';
import { endpointList, endpoints } from '../src/endpoints.ts';
import { problemSchema } from '../src/errors.ts';
import { createFakeServer, scenarios } from '../src/fake/index.ts';
import type { FakeAnswer, Scenario } from '../src/fake/index.ts';
import {
  avatarFixture,
  completionFixture,
  fixtures,
  guestRequestFixture,
  progressQueryFixture,
  refusedUsernameFixture,
  takenUsernameFixture,
} from '../src/fixtures/index.ts';

const {
  authGuest,
  checkUsername,
  completeSession,
  createSession,
  getConfig,
  getMe,
  getProfile,
  getProgress,
  getToday,
  listChallenges,
  updateMe,
  updateProfile,
} = endpoints;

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

const partFor = (endpoint: Endpoint, wanted: 'params' | 'query' | 'body') =>
  fixtures.find(({ endpoint: id, part }) => id === endpoint.id && part === wanted)?.value;

/** The request each endpoint's first fixtures make. */
const requestFor = (endpoint: Endpoint, token: string | undefined) => ({
  token,
  params: partFor(endpoint, 'params') as Record<string, string> | undefined,
  query: partFor(endpoint, 'query') as Record<string, string | number> | undefined,
  body: partFor(endpoint, 'body'),
});

describe('the fake server (§19.6, ADR 0042)', () => {
  it.each(scenarios)(
    '§19.6: every endpoint of the registry answers in "%s", and each answer parses with its schema',
    (scenario) => {
      const { server, token } = signedIn(scenario);

      for (const endpoint of endpointList) {
        const answer = server.handle(endpoint, requestFor(endpoint, token));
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
      const { status } = answered(server.handle(endpoint, requestFor(endpoint, token)));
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
      answered(server.handle(getProgress, { token, query: progressQueryFixture })).body,
    );

    if (current !== undefined) expect(streak.current).toBe(current);
    if (status !== undefined) expect(streak.status).toBe(status);
  });

  it.each([
    ['newPlayer', 'casual', 20],
    ['frozenStreak', 'serious', 100],
  ] as const)(
    'XP-03: "%s" counts toward the goal the player changed to',
    (scenario, tier, target) => {
      const { server, token } = signedIn(scenario);
      server.handle(updateMe, { token, body: { dailyGoal: tier } });
      const { dailyGoal } = getProgress.success.body.parse(
        answered(server.handle(getProgress, { token, query: progressQueryFixture })).body,
      );
      expect(dailyGoal).toEqual({ tier, target });
    },
  );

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

  it('D5-01: answers a Daily 5 for the date asked, carrying its five questions', () => {
    const { server, token } = signedIn('newPlayer');
    const sessionOf = (date: string) =>
      createSession.success.body.parse(
        answered(server.handle(createSession, { token, body: { source: 'daily_5', date } })).body,
      );
    const today = sessionOf('2026-12-18');
    expect(today).toMatchObject({ source: 'daily_5', date: '2026-12-18', status: 'open' });
    if (today.source !== 'daily_5') throw new Error('Not a Daily 5.');
    expect(today.set.questions).toHaveLength(5);
    expect(sessionOf('2026-12-19').id).not.toBe(today.id);
    expect(sessionOf('2026-12-18').id).toBe(today.id);
  });

  it('answers a quiz session for the quiz and the mode asked', () => {
    const { server, token } = signedIn('newPlayer');
    const body = { source: 'quiz', quizId: 'quiz-world-capitals', mode: 'standard' };
    const session = createSession.success.body.parse(
      answered(server.handle(createSession, { token, body })).body,
    );
    expect(session).toMatchObject({
      source: 'quiz',
      quizId: 'quiz-world-capitals',
      mode: 'standard',
    });
  });

  it('DLY-06: a completed Global Daily has a rank; a Daily 5, its own five-question summary, and a quiz have none', () => {
    const { server, token } = signedIn('newPlayer');
    const completionBody = partFor(completeSession, 'body');
    const percentileOf = (body: unknown) => {
      const session = createSession.success.body.parse(
        answered(server.handle(createSession, { token, body })).body,
      );
      const result = completeSession.success.body.parse(
        answered(
          server.handle(completeSession, {
            token,
            params: { sessionId: session.id },
            body: completionBody,
          }),
        ).body,
      );
      expect(result.sessionId).toBe(session.id);
      return [result.percentile, result.evaluation.score.questionCount];
    };

    expect(percentileOf({ source: 'global_daily', date: '2026-12-18' })).toEqual([71, 8]);
    expect(percentileOf({ source: 'daily_5', date: '2026-12-18' })).toEqual([null, 5]);
    expect(
      percentileOf({ source: 'quiz', quizId: 'quiz-world-capitals', mode: 'relaxed' })[0],
    ).toBeNull();
  });

  it('DLY-06: a Daily 5 completed after the app restarts still has no rank', () => {
    const before = signedIn('newPlayer');
    const session = createSession.success.body.parse(
      answered(
        before.server.handle(createSession, {
          token: before.token,
          body: { source: 'daily_5', date: '2026-12-18' },
        }),
      ).body,
    );
    // A new fake, as on the app's next launch: the session and the outbox outlive it.
    const after = signedIn('newPlayer');
    const result = completeSession.success.body.parse(
      answered(
        after.server.handle(completeSession, {
          token: after.token,
          params: { sessionId: session.id },
          body: partFor(completeSession, 'body'),
        }),
      ).body,
    );
    expect(result).toMatchObject({ sessionId: session.id, percentile: null });
  });

  it('XP-03: "goalMet" answers XP past the daily goal', () => {
    const { server, token } = signedIn('goalMet');
    const progress = answered(
      server.handle(endpoints.getProgress, {
        token,
        query: { timeZone: 'Europe/London', utcOffsetMinutes: 0 },
      }),
    ).body as { xp: { today: number }; dailyGoal: { target: number } };
    expect(progress.xp.today).toBeGreaterThan(progress.dailyGoal.target);
  });

  it('XP-03: a changed goal holds in "goalMet"', () => {
    const { server, token } = signedIn('goalMet');
    const query = { timeZone: 'Europe/London', utcOffsetMinutes: 0 };
    const goal = () =>
      (
        answered(server.handle(endpoints.getProgress, { token, query })).body as {
          dailyGoal: { tier: string };
        }
      ).dailyGoal.tier;
    expect(goal()).toBe('regular');
    server.handle(endpoints.updateMe, { token, body: { dailyGoal: 'serious' } });
    expect(goal()).toBe('serious');
  });

  it('§19.6: "daily5Played" answers the Daily 5 completed, with its result', () => {
    const { server, token } = signedIn('daily5Played');
    const session = createSession.success.body.parse(
      answered(
        server.handle(createSession, { token, body: { source: 'daily_5', date: '2026-12-18' } }),
      ).body,
    );
    expect(session).toMatchObject({ status: 'completed', date: '2026-12-18' });
    expect(session.result).toMatchObject({
      sessionId: session.id,
      creditedDate: '2026-12-18',
      percentile: null,
      evaluation: { score: { questionCount: 5 } },
    });
  });

  it('ONB-07: a new player has the generated name, not chosen, and no avatar', () => {
    const { server, token } = signedIn('newPlayer');
    expect(answered(server.handle(getProfile, { token })).body).toMatchObject({
      usernameChosen: false,
      avatar: null,
    });
  });

  it('§19.6: "hundredDayStreak" has a chosen name and an avatar', () => {
    const { server, token } = signedIn('hundredDayStreak');
    expect(answered(server.handle(getProfile, { token })).body).toMatchObject({
      usernameChosen: true,
      avatar: avatarFixture,
    });
  });

  it('ONB-07, PRF-05: remembers a saved name, now chosen, and a saved avatar', () => {
    const { server, token } = signedIn('newPlayer');
    server.handle(updateProfile, { token, body: { username: 'SamR' } });
    server.handle(updateProfile, { token, body: { avatar: avatarFixture } });
    expect(answered(server.handle(getProfile, { token })).body).toEqual({
      username: 'SamR',
      usernameChosen: true,
      avatar: avatarFixture,
    });
  });

  it('DS-04 1.3: keeping the generated name marks it chosen', () => {
    const { server, token } = signedIn('newPlayer');
    const { username } = getProfile.success.body.parse(
      answered(server.handle(getProfile, { token })).body,
    );
    expect(server.handle(updateProfile, { token, body: { username } })).toMatchObject({
      status: 200,
      body: { username, usernameChosen: true },
    });
  });

  it('ADR 0062: refuses a taken name and a name the filter refuses, and keeps the old one', () => {
    const { server, token } = signedIn('newPlayer');
    expect(
      server.handle(updateProfile, { token, body: { username: takenUsernameFixture } }),
    ).toMatchObject({
      status: 409,
      body: { code: 'username_taken' },
    });
    expect(
      server.handle(updateProfile, { token, body: { username: refusedUsernameFixture } }),
    ).toMatchObject({
      status: 422,
      body: { code: 'username_not_allowed' },
    });
    expect(answered(server.handle(getProfile, { token })).body).toMatchObject({
      usernameChosen: false,
    });
  });

  it.each([
    [takenUsernameFixture, 'taken'],
    [refusedUsernameFixture, 'not_allowed'],
    ['SamR', 'available'],
  ] as const)('DS-05 board 11: the check answers "%s" as %s', (username, result) => {
    const { server, token } = signedIn('newPlayer');
    expect(server.handle(checkUsername, { token, query: { username } })).toMatchObject({
      status: 200,
      body: { result },
    });
  });

  it.each([
    ['to_play', ['in_progress', 'your_turn']],
    ['waiting', ['waiting', 'waiting']],
    ['finished', ['won', 'lost', 'draw', 'expired', 'expired']],
  ] as const)('CHL-03: "challenges" lists %s', (status, states) => {
    const { server, token } = signedIn('challenges');
    const page = listChallenges.success.body.parse(
      answered(server.handle(listChallenges, { token, query: { status } })).body,
    );
    expect(page.items.map((challenge) => challenge.state)).toEqual(states);
  });

  it.each([
    ['challengeWon', 'won'],
    ['challengeLost', 'lost'],
    ['challengeDrawn', 'draw'],
  ] as const)(
    'CHL-03: "%s" has one challenge over, and today’s eight played',
    (scenario, state) => {
      const date = '2026-12-23';
      const server = createFakeServer({
        scenario,
        dateBefore: (days) => addDays(parseLocalDate(date), -days),
      });
      const { token } = authGuest.success.body.parse(
        answered(server.handle(authGuest, { body: guestRequestFixture })).body,
      ).session;
      const { items } = listChallenges.success.body.parse(
        answered(server.handle(listChallenges, { token, query: { status: 'finished' } })).body,
      );
      expect(items).toMatchObject([{ state, opponent: { username: 'Maya' } }]);
      const eight = (on: string) =>
        answered(
          server.handle(createSession, { token, body: { source: 'global_daily', date: on } }),
        ).body;
      expect(eight(date)).toMatchObject({ status: 'completed' });
      expect(eight('2026-12-24')).toMatchObject({ status: 'open' });
    },
  );

  it('CHL-03: every other scenario has no challenge, so "Your turn" collapses', () => {
    const { server, token } = signedIn('newPlayer');
    expect(server.handle(listChallenges, { token, query: { status: 'to_play' } })).toMatchObject({
      status: 200,
      body: { items: [], nextCursor: null },
    });
  });

  it('refuses a query or params the contract refuses', () => {
    const { server, token } = signedIn('newPlayer');
    for (const query of [undefined, { status: 'your_turn' }]) {
      expect(server.handle(listChallenges, { token, query })).toMatchObject({
        status: 400,
        body: { code: 'invalid_request' },
      });
    }
    expect(
      server.handle(completeSession, {
        token,
        params: { sessionId: 'not a valid id' },
        body: partFor(completeSession, 'body'),
      }),
    ).toMatchObject({ status: 400 });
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

describe('the fake server holds each completion as the API does (ADR 0121, OFF-03)', () => {
  const sessionId = 'session-2026-12-20';
  const completion = { ...completionFixture, completedAt: '2026-12-20T12:05:00.000Z' };
  const complete = (
    server: ReturnType<typeof createFakeServer>,
    token: string | undefined,
    idempotencyKey: string,
    body: unknown = completion,
  ) => server.handle(completeSession, { token, params: { sessionId }, body, idempotencyKey });
  const memory = () => {
    const values = new Map<string, string>();
    return {
      get: (key: string) => values.get(key),
      set: (key: string, value: string) => void values.set(key, value),
    };
  };

  it('RES-05: "resultNotSent" takes a result at the fifth try, after a Retry-After at the fourth', () => {
    const { server, token } = signedIn('resultNotSent');
    const tries = Array.from({ length: 5 }, () => answered(complete(server, token, 'key-1')));
    expect(tries.map(({ status }) => status)).toEqual([500, 500, 500, 503, 200]);
    expect(tries.map(({ retryAfterSeconds }) => retryAfterSeconds)).toEqual([
      undefined,
      undefined,
      undefined,
      20,
      undefined,
    ]);
    expect(server.arrivals(sessionId)).toHaveLength(5);
  });

  it('CHL-03: "challengeLate" has the challenge’s result once a completion has arrived', () => {
    const { server, token } = signedIn('challengeLate');
    const finished = () =>
      endpoints.listChallenges.success.body.parse(
        answered(server.handle(endpoints.listChallenges, { token, query: { status: 'finished' } }))
          .body,
      ).items;
    expect(finished()).toEqual([]);
    complete(server, token, 'key-1');
    expect(finished()).toMatchObject([{ state: 'lost', opponent: { username: 'Maya' } }]);
  });

  it('STK-02: "streakCorrected" answers with a shorter streak than the app counts', () => {
    const { server, token } = signedIn('streakCorrected');
    const { progress } = completeSession.success.body.parse(
      answered(complete(server, token, 'key-1')).body,
    );
    expect(progress.streak).toMatchObject({ current: 11, status: 'lit' });
  });

  it('credits the first completion on the date of its session, and the session and progress show it', () => {
    const { server, token } = signedIn('newPlayer');
    const result = completeSession.success.body.parse(
      answered(complete(server, token, 'key-1')).body,
    );
    expect(result).toMatchObject({ sessionId, creditedDate: '2026-12-20' });
    expect(result.progress.streak).toMatchObject({ current: 1, lastCreditedDate: '2026-12-20' });
    expect(result.progress.xp.total).toBe(result.xpEarned);
    const session = answered(
      server.handle(createSession, { token, body: { source: 'global_daily', date: '2026-12-20' } }),
    ).body;
    expect(session).toMatchObject({ status: 'completed', result });
    expect(
      answered(server.handle(getProgress, { token, query: progressQueryFixture })).body,
    ).toEqual(result.progress);
  });

  it('answers a repeat under any key with the stored result, and logs each arrival', () => {
    const { server, token } = signedIn('newPlayer');
    const first = answered(complete(server, token, 'key-1')).body;
    expect(answered(complete(server, token, 'key-1')).body).toEqual(first);
    expect(answered(complete(server, token, 'key-2')).body).toEqual(first);
    const arrivals = server.arrivals(sessionId);
    expect(arrivals.map(({ key }) => key)).toEqual(['key-1', 'key-1', 'key-2']);
    expect(new Set(arrivals.map(({ bodyHash }) => bodyHash)).size).toBe(1);
  });

  it('D5-02: credits a Daily 5 once, to the XP and the streak', () => {
    const { server, token } = signedIn('newPlayer');
    const progress = () =>
      getProgress.success.body.parse(
        answered(server.handle(getProgress, { token, query: progressQueryFixture })).body,
      );
    const before = progress();
    const params = { sessionId: 'session-daily5-2026-12-20' };
    const send = (idempotencyKey: string) =>
      completeSession.success.body.parse(
        answered(
          server.handle(completeSession, { token, params, body: completion, idempotencyKey }),
        ).body,
      );
    const result = send('key-2');
    expect(send('key-3')).toEqual(result);
    expect(result).toMatchObject({ creditedDate: '2026-12-20', percentile: null });
    expect(progress()).toEqual(result.progress);
    expect(result.progress.streak).toMatchObject({ current: 1, lastCreditedDate: '2026-12-20' });
    expect(result.progress.xp.total).toBe(before.xp.total + result.xpEarned);
    const session = answered(
      server.handle(createSession, { token, body: { source: 'daily_5', date: '2026-12-20' } }),
    ).body;
    expect(session).toMatchObject({ status: 'completed', result });
  });

  it('XP-03: answers progress as of the date it is given, and a new day starts at 0 XP', () => {
    const ledger = memory();
    const on = (today: string) => {
      const dateBefore = (days: number) => addDays(parseLocalDate(today), -days);
      const server = createFakeServer({ ledger, dateBefore });
      const guest = authGuest.success.body.parse(
        answered(server.handle(authGuest, { body: guestRequestFixture })).body,
      );
      const { token } = guest.session;
      const progress = () =>
        getProgress.success.body.parse(
          answered(server.handle(getProgress, { token, query: progressQueryFixture })).body,
        );
      return { server, token, progress };
    };
    const first = on('2026-12-20');
    expect(first.progress()).toMatchObject({ asOfDate: '2026-12-20', xp: { total: 0, today: 0 } });
    complete(first.server, first.token, 'key-1');
    const { xp } = first.progress();
    expect(xp.today).toBeGreaterThan(0);
    expect(on('2026-12-21').progress()).toMatchObject({
      asOfDate: '2026-12-21',
      xp: { total: xp.total, today: 0 },
    });
  });

  describe('STK-03: the date of a completion, and not of its session, is credited', () => {
    const at = (today: string, completedOn: string) => {
      const server = createFakeServer({
        dateBefore: (days) => addDays(parseLocalDate(today), -days),
        completedOn: () => completedOn,
      });
      const guest = authGuest.success.body.parse(
        answered(server.handle(authGuest, { body: guestRequestFixture })).body,
      );
      const { token } = guest.session;
      const result = completeSession.success.body.parse(
        answered(complete(server, token, 'key-1')).body,
      );
      const days = getToday.success.body.parse(
        answered(server.handle(getToday, { token, query: progressQueryFixture })).body,
      );
      return { result, today: days };
    };

    it('finished past midnight', () => {
      const { result, today } = at('2026-12-21', '2026-12-21');
      expect(result).toMatchObject({
        creditedDate: '2026-12-21',
        progress: {
          asOfDate: '2026-12-21',
          xp: { today: result.xpEarned },
          streak: { current: 1, status: 'lit', lastCreditedDate: '2026-12-21' },
        },
      });
      expect(today).toMatchObject({ playedDates: ['2026-12-21'], globalDailyFinished: true });
      expect(today.yesterday).not.toBeNull();
    });

    it('sent the day after it was finished', () => {
      const { result } = at('2026-12-21', '2026-12-20');
      expect(result).toMatchObject({
        creditedDate: '2026-12-20',
        progress: {
          asOfDate: '2026-12-21',
          xp: { total: result.xpEarned, today: 0 },
          streak: { current: 1, status: 'at_risk', lastCreditedDate: '2026-12-20' },
        },
      });
    });
  });

  it('refuses the same key with another body: idempotency_key_reused', () => {
    const { server, token } = signedIn('newPlayer');
    complete(server, token, 'key-1');
    const other = { ...completion, completedAt: '2026-12-20T12:06:00.000Z' };
    expect(answered(complete(server, token, 'key-1', other))).toMatchObject({
      status: 422,
      body: { code: 'idempotency_key_reused' },
    });
  });

  it('keeps its ledger in the store it is given, so a relaunch answers the stored result', () => {
    const ledger = memory();
    const before = createFakeServer({ ledger, launchId: 'first' });
    const token = answered(before.handle(authGuest, { body: guestRequestFixture })).body as {
      session: { token: string };
    };
    const first = answered(complete(before, token.session.token, 'key-1')).body;
    const after = createFakeServer({ ledger, launchId: 'second' });
    const again = authGuest.success.body.parse(
      answered(after.handle(authGuest, { body: guestRequestFixture })).body,
    );
    expect(answered(complete(after, again.session.token, 'key-1')).body).toEqual(first);
    const arrivals = after.arrivals(sessionId);
    expect(arrivals).toHaveLength(2);
    expect(arrivals.map(({ launchId }) => launchId)).toEqual(['first', 'second']);
  });
});

describe('the fake server knows the player’s days (ADR 0139)', () => {
  /** What Today reads on a date: the fake has no calendar, so its caller gives the dates. */
  function todayOn(scenario: Scenario, date: string, playDaily = false) {
    let now = date;
    const server = createFakeServer({
      scenario,
      dateBefore: (days) => addDays(parseLocalDate(now), -days),
    });
    const { session } = authGuest.success.body.parse(
      answered(server.handle(authGuest, { body: guestRequestFixture })).body,
    );
    const { token } = session;
    const read = () =>
      getToday.success.body.parse(
        answered(server.handle(getToday, { token, query: progressQueryFixture })).body,
      );
    const finish = (sessionId: string) =>
      server.handle(completeSession, { token, params: { sessionId }, body: completionFixture });
    if (playDaily) finish(`session-${date}`);
    return { read, finish, turnTo: (next: string) => (now = next) };
  }

  it.each([
    ['newPlayer', 'first_day'],
    ['building', 'building'],
    ['regular', 'regular'],
    ['dayDone', 'regular'],
    ['hundredDayStreak', 'regular'],
    ['frozenStreak', 'regular'],
    ['occasional', 'occasional'],
    ['returning', 'returning'],
  ] as const)('ADR 0136: on any date, "%s" is of the type %s', (scenario, type) => {
    for (const date of ['2026-12-23', '2027-03-01']) {
      const today = todayOn(scenario, date).read();
      const history = { ...today, playedDates: today.playedDates.map(parseLocalDate) };
      expect(today.asOfDate).toBe(date);
      expect(playerTypeOf(history, parseLocalDate(date))).toBe(type);
    }
  });

  it('the streak’s last day moves with the caller’s today', () => {
    const last = (scenario: Scenario) => {
      const server = createFakeServer({
        scenario,
        dateBefore: (days) => addDays(parseLocalDate('2027-03-01'), -days),
      });
      const { session } = authGuest.success.body.parse(
        answered(server.handle(authGuest, { body: guestRequestFixture })).body,
      );
      const query = progressQueryFixture;
      return getProgress.success.body.parse(
        answered(server.handle(getProgress, { token: session.token, query })).body,
      ).streak.lastCreditedDate;
    };
    expect(last('regular')).toBe('2027-02-28');
    expect(last('hundredDayStreak')).toBe('2027-03-01');
    expect(last('returning')).toBe('2026-12-27');
    expect(last('newPlayer')).toBeNull();
  });

  it('a finished Global Daily is a day played, and yesterday’s result the next day', () => {
    const { read, turnTo } = todayOn('newPlayer', '2026-12-23', true);
    expect(read()).toMatchObject({
      playedDates: ['2026-12-23'],
      daysPlayed: 1,
      globalDailyFinished: true,
      yesterday: null,
    });
    turnTo('2026-12-24');
    expect(read()).toMatchObject({
      asOfDate: '2026-12-24',
      yesterday: { correctCount: 6, questionCount: 8 },
    });
  });

  it('D5-02: a finished Daily 5 is a day played, and the Global Daily adds none to it', () => {
    const { read, finish } = todayOn('newPlayer', '2026-12-23');
    finish('session-daily5-2026-12-23');
    const day = { playedDates: ['2026-12-23'], daysPlayed: 1 };
    expect(read()).toMatchObject({ ...day, globalDailyFinished: false });
    finish('session-2026-12-23');
    expect(read()).toMatchObject({ ...day, globalDailyFinished: true });
  });

  it('a day already played is not played twice', () => {
    const { daysPlayed, playedDates } = todayOn('hundredDayStreak', '2026-12-23').read();
    const after = todayOn('hundredDayStreak', '2026-12-23', true).read();
    expect(after).toMatchObject({ daysPlayed, playedDates });
  });
});

import type * as z from 'zod';
import type { Challenge, ChallengePage, ChallengeStatus } from '../areas/challenges.ts';
import type {
  GuestRequest,
  Player,
  Profile,
  UpdatePlayer,
  UpdateProfile,
} from '../areas/identity.ts';
import type { Progress } from '../areas/progress.ts';
import type { Today } from '../areas/today.ts';
import type { Completion, CompletionResult, CreateSession, Session } from '../areas/sessions.ts';
import type { DailyGoalTier } from '../rules.ts';
import type { Endpoint } from '../endpoint.ts';
import { endpoints } from '../endpoints.ts';
import type { ErrorCode } from '../errors.ts';
import {
  buildingProgressFixture,
  challengeFixtures,
  chosenProfileFixture,
  completedDaily5SessionFixture,
  completionResultFixture,
  configFixture,
  daily5ResultFixture,
  daily5SessionFixture,
  emptyChallengePageFixture,
  newPlayerProgressFixture,
  finishedChallengePageFixture,
  fixtures,
  frozenStreakProgressFixture,
  gameRulesFixture,
  globalDailySessionFixture,
  guestResponseFixture,
  hundredDayStreakProgressFixture,
  newPlayerProfileFixture,
  occasionalProgressFixture,
  playerFixture,
  problemFixtures,
  quizSessionFixture,
  refusedUsernameFixture,
  regularPlayedProgressFixture,
  regularProgressFixture,
  returningProgressFixture,
  takenUsernameFixture,
  todayFixtures,
  toPlayChallengePageFixture,
  usernameAvailableFixture,
  usernameNotAllowedFixture,
  usernameTakenFixture,
  waitingChallengePageFixture,
} from '../fixtures/index.ts';

// The fake server (spec §19.6, ADR 0042): it answers the registry's endpoints from the fixtures,
// inside the caller's own process. It remembers what the API's identity rules need and each
// player's goal and profile. A session's source is read from the id the fake gave it, so it
// survives the app's restart as the session does. It has no calendar and waits for nothing: its
// caller gives the dates, and does the waiting that `delayMs` asks for.

export const scenarios = [
  'newPlayer',
  /** Twelve days in a row, nothing played yet today, and one friend's challenge waiting. */
  'regular',
  'hundredDayStreak',
  'frozenStreak',
  /** With `newPlayer` and `hundredDayStreak`, a player of each type (ADR 0136). */
  'building',
  'occasional',
  'returning',
  'offline',
  'slowNetwork',
  'serverErrors',
  'forcedUpdate',
  'rateLimited',
  /** No token is accepted, not even a new one: what a player sees when renewing doesn't help. */
  'sessionExpired',
  /** One challenge in each ChallengeCard state (spec §12.9), the expired ones included. */
  'challenges',
  /** The Daily 5 comes back completed, as on a second device. */
  'daily5Played',
  /** Today's XP is past the daily goal. */
  'goalMet',
  /** Today's eight and the Daily 5 both come back completed, and the goal is met. */
  'dayDone',
  /** Today's eight comes back completed, and one friend's challenge is over, with this result. */
  'challengeWon',
  'challengeLost',
  'challengeDrawn',
  /** A regular player whose result the server takes at the fifth try only. */
  'resultNotSent',
  /** A regular player whose streak the server puts at 11 days, not 13, with the day's first result. */
  'streakCorrected',
  /** As `streakCorrected`, with a friend's challenge whose result the same answer brings. */
  'challengeLate',
] as const;
export type Scenario = (typeof scenarios)[number];

type Values = Readonly<Record<string, string | number | undefined>>;

export interface FakeRequest {
  readonly params?: Values | undefined;
  readonly query?: Values | undefined;
  readonly body?: unknown;
  /** The bearer token. */
  readonly token?: string | undefined;
  readonly ifNoneMatch?: string | undefined;
  readonly idempotencyKey?: string | undefined;
}

/** One completion as it reached the fake, so a test can count keys, bodies and launches. */
export interface Arrival {
  readonly key: string;
  readonly bodyHash: string;
  /** The launch of the app it came from: the fake server's caller names it. */
  readonly launchId: string;
}

/** Where the fake keeps its ledger: in memory, or a store that outlives the app (ADR 0130). */
export interface LedgerStore {
  get(key: string): string | undefined;
  set(key: string, value: string): void;
}

interface Ledger {
  readonly arrivals: Arrival[];
  result?: CompletionResult;
}

export type FakeAnswer =
  | { readonly offline: true }
  | {
      readonly status: number;
      readonly body?: unknown;
      readonly etag?: string;
      readonly retryAfterSeconds?: number;
      readonly delayMs?: number;
    };

/** Past the 3 s and 6 s stages of a slow screen, inside the client's 10 s limit. */
const slowMs = 7000;
/** Long enough to see that a result is being sent, and what its answer changes. */
const slowSendMs = 1500;
const slowSends: readonly Scenario[] = ['resultNotSent', 'streakCorrected', 'challengeLate'];
const shorterStreak: readonly Scenario[] = ['streakCorrected', 'challengeLate'];
/** `resultNotSent`'s fourth answer: long enough to press Try now while it runs. */
const retryAfterSeconds = 20;

function refuse(code: ErrorCode): FakeAnswer {
  const body = problemFixtures[code];
  return {
    status: body.status,
    body,
    ...(body.retryAfterSeconds !== undefined && { retryAfterSeconds: body.retryAfterSeconds }),
  };
}

function memoryStore(): LedgerStore {
  const values = new Map<string, string>();
  return { get: (key) => values.get(key), set: (key, value) => void values.set(key, value) };
}

/** FNV-1a: enough to tell two bodies apart in a log. */
function hashOf(value: unknown): string {
  let hash = 0x811c9dc5;
  for (const char of JSON.stringify(value)) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Progress with a session's XP credited on a date: no grading, that is the API's (ADR 0130). */
function credit(progress: Progress, date: string, xp: number, isNewDay: boolean): Progress {
  const { asOfDate, streak } = progress;
  const last = streak.lastCreditedDate;
  // shortcut: each new day credited counts as the next in a row; grade gaps if a scenario needs them.
  const current = isNewDay && last !== date ? streak.current + 1 : streak.current;
  const lastCreditedDate = last !== null && last > date ? last : date;
  return {
    ...progress,
    xp: {
      total: progress.xp.total + xp,
      today: progress.xp.today + (asOfDate === date ? xp : 0),
    },
    streak: {
      ...streak,
      current,
      best: Math.max(streak.best, current),
      status: lastCreditedDate >= asOfDate ? 'lit' : 'at_risk',
      lastCreditedDate,
    },
  };
}

/** Whose progress and days a scenario answers with: a new player's unless it is listed. */
const newPlayer = { progress: newPlayerProgressFixture, today: todayFixtures.firstDay };
const regular = { progress: regularProgressFixture, today: todayFixtures.regularBefore };
const regularPlayed = {
  progress: regularPlayedProgressFixture,
  today: todayFixtures.regularPlayed,
};
const fakePlayers: Partial<Record<Scenario, { progress: Progress; today: Today }>> = {
  regular,
  resultNotSent: regular,
  streakCorrected: regular,
  challengeLate: regular,
  challenges: regular,
  daily5Played: regularPlayed,
  goalMet: regularPlayed,
  dayDone: regularPlayed,
  challengeWon: regularPlayed,
  challengeLost: regularPlayed,
  challengeDrawn: regularPlayed,
  hundredDayStreak: { progress: hundredDayStreakProgressFixture, today: todayFixtures.regular },
  frozenStreak: { progress: frozenStreakProgressFixture, today: todayFixtures.frozen },
  building: { progress: buildingProgressFixture, today: todayFixtures.building },
  occasional: { progress: occasionalProgressFixture, today: todayFixtures.occasional },
  returning: { progress: returningProgressFixture, today: todayFixtures.returning },
};

/** The one challenge a scenario has, waiting or over, with the designs' points. */
const { yourTurn, won } = challengeFixtures;
const maya = { ...yourTurn, opponent: { username: 'Maya' } };
const over = { ...won, sentByMe: false, opponent: maya.opponent };
const lost: Challenge = {
  ...over,
  // Each its own, as Today tells by it which result was seen.
  code: 'LOST01',
  state: 'lost',
  mine: { points: 590, correctCount: 5 },
  theirs: { points: 640, correctCount: 6 },
};
const oneChallenge: Partial<Record<Scenario, Challenge>> = {
  regular: maya,
  challengeWon: {
    ...over,
    mine: { points: 790, correctCount: 7 },
    theirs: { points: 640, correctCount: 6 },
  },
  challengeLost: lost,
  challengeLate: { ...lost, code: 'LATE01' },
  challengeDrawn: {
    ...over,
    code: 'DRAW01',
    state: 'draw',
    mine: { points: 640, correctCount: 6 },
    theirs: { points: 640, correctCount: 6 },
  },
};

/** The scenarios whose player has finished today's eight, or the Daily 5, on another device. */
const eightPlayed: readonly Scenario[] = [
  'dayDone',
  'challengeWon',
  'challengeLost',
  'challengeDrawn',
];
const daily5Played: readonly Scenario[] = ['dayDone', 'daily5Played'];

/** A date's number in an unbroken count of days. This package reads no clock, so it has no `Date`. */
function dayNumber(date: string) {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  // Years from March on, so a leap day is a year's last.
  const y = month < 3 ? year - 1 : year;
  const leapDays = Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400);
  return 365 * y + leapDays + Math.floor((153 * ((month + 9) % 12) + 2) / 5) + day;
}
/** The whole days from one date to a later one. */
const daysFrom = (date: string, to: string) => dayNumber(to) - dayNumber(date);

/** Whether the contract refuses this part of a request. */
const refuses = (schema: z.ZodType | null, value: unknown): boolean =>
  schema !== null && !schema.safeParse(value).success;

/** The first answer the fixtures hold for an endpoint: `undefined` when it has no body. */
const fixtureFor = (endpoint: Endpoint): unknown =>
  fixtures.find((fixture) => fixture.endpoint === endpoint.id && fixture.part === 'response')
    ?.value;

export function createFakeServer({
  scenario = 'newPlayer',
  ledger = memoryStore(),
  launchId = 'launch',
  dateBefore,
  completedOn,
}: {
  scenario?: Scenario;
  ledger?: LedgerStore;
  launchId?: string;
  /** The date so many days before the player's today. Without it, the fixtures' own dates stay. */
  dateBefore?: (days: number) => string;
  /** The local date a completion finished on. Without it, its session's own date. */
  completedOn?: (completion: Completion) => string;
} = {}) {
  const fakePlayer = fakePlayers[scenario] ?? newPlayer;
  const devices = new Map<string, { readonly secret: string; readonly playerId: string }>();
  const players = new Map<string, Player>();
  const profiles = new Map<string, Profile>();
  const tokens = new Map<string, string>();
  /** The goals players changed; a scenario's progress keeps its own tier until then. */
  const goals = new Map<string, DailyGoalTier>();
  const challengePages = {
    to_play: toPlayChallengePageFixture,
    waiting: waitingChallengePageFixture,
    finished: finishedChallengePageFixture,
  };

  /** Its end moves with the caller's today, so a challenge that waits is still open. */
  function challengesOf(status: ChallengeStatus): ChallengePage {
    const isLate = scenario === 'challengeLate' && ledger.get('progress') === undefined;
    const one = isLate ? undefined : oneChallenge[scenario];
    const isListed = one && (one.state === 'your_turn' ? 'to_play' : 'finished') === status;
    const { items, nextCursor } =
      scenario === 'challenges' ? challengePages[status] : emptyChallengePageFixture;
    return {
      items: (isListed ? [one] : items).map((challenge) => {
        const { asOfDate } = newPlayer.today;
        const { expiresAt } = challenge;
        const moved = dateBefore?.(daysFrom(expiresAt.slice(0, 10), asOfDate));
        return moved ? { ...challenge, expiresAt: moved + expiresAt.slice(10) } : challenge;
      }),
      nextCursor,
    };
  }

  function guest({ deviceId, deviceSecret }: GuestRequest): FakeAnswer {
    const known = devices.get(deviceId);
    if (known !== undefined && known.secret !== deviceSecret) {
      return refuse('device_credential_invalid');
    }
    const playerId = known?.playerId ?? `player-${String(devices.size + 1).padStart(4, '0')}`;
    if (known === undefined) {
      devices.set(deviceId, { secret: deviceSecret, playerId });
      players.set(playerId, { ...playerFixture, playerId });
      profiles.set(
        playerId,
        scenario === 'hundredDayStreak' ? chosenProfileFixture : newPlayerProfileFixture,
      );
    }
    const token = `fake-session-token-${String(tokens.size + 1).padStart(4, '0')}`;
    tokens.set(token, playerId);
    return {
      status: 200,
      body: {
        ...guestResponseFixture,
        playerId,
        isNew: known === undefined,
        session: { ...guestResponseFixture.session, token },
      },
    };
  }

  const ledgerOf = (sessionId: string): Ledger =>
    JSON.parse(ledger.get(sessionId) ?? '{"arrivals":[]}') as Ledger;

  function progressOf(asOfDate = dateBefore?.(0)): Progress {
    const kept = ledger.get('progress');
    if (kept === undefined) {
      const { progress } = fakePlayer;
      if (asOfDate === undefined) return progress;
      const last = progress.streak.lastCreditedDate;
      const lastCreditedDate = last && (dateBefore?.(daysFrom(last, progress.asOfDate)) ?? last);
      return { ...progress, asOfDate, streak: { ...progress.streak, lastCreditedDate } };
    }
    const progress = JSON.parse(kept) as Progress;
    if (asOfDate === undefined || asOfDate === progress.asOfDate) return progress;
    const { streak, xp } = progress;
    const status = streak.status === 'lit' ? 'at_risk' : streak.status;
    return { ...progress, asOfDate, xp: { ...xp, today: 0 }, streak: { ...streak, status } };
  }

  /** The dates credited with a daily set finished here. */
  const finishedDates = () => JSON.parse(ledger.get('finishedDates') ?? '[]') as string[];

  /** The scenario's days, moved to the caller's today, with the daily sets finished here. */
  function todayOf(): Today {
    if (dateBefore === undefined) return fakePlayer.today;
    const { asOfDate, playedDates, ...rest } = fakePlayer.today;
    const before = playedDates.map((played) => dateBefore(daysFrom(played, asOfDate)));
    const finished = finishedDates();
    const added = finished.filter((played) => !before.includes(played));
    const score = ledgerOf(`session-${dateBefore(1)}`).result;
    return {
      ...rest,
      asOfDate: dateBefore(0),
      playedDates: [...before, ...added].filter((played) => played >= dateBefore(30)),
      daysPlayed: rest.daysPlayed + added.length,
      globalDailyFinished:
        rest.globalDailyFinished || ledger.get('globalDailyFinished') !== undefined,
      yesterday: score
        ? {
            correctCount: score.evaluation.score.correctCount,
            questionCount: score.evaluation.score.questionCount,
            percentile: score.percentile,
          }
        : rest.yesterday,
    };
  }

  /** The first completion is credited; a repeat under any key gets its result (ADR 0121). */
  function complete(sessionId: string, completion: Completion, key = ''): FakeAnswer {
    const held = ledgerOf(sessionId);
    const bodyHash = hashOf(completion);
    if (held.arrivals.some((arrival) => arrival.key === key && arrival.bodyHash !== bodyHash)) {
      return refuse('idempotency_key_reused');
    }
    held.arrivals.push({ key, bodyHash, launchId });
    if (scenario === 'resultNotSent' && held.arrivals.length < 5) {
      ledger.set(sessionId, JSON.stringify(held));
      if (held.arrivals.length < 4) return refuse('internal_error');
      const body = { ...problemFixtures.service_unavailable, retryAfterSeconds };
      return { status: body.status, body, retryAfterSeconds };
    }
    held.result ??= resultOf(sessionId, completion);
    ledger.set(sessionId, JSON.stringify(held));
    return { status: endpoints.completeSession.success.status, body: held.result };
  }

  function resultOf(sessionId: string, completion: Completion): CompletionResult {
    if (sessionId.startsWith('session-quiz-')) {
      // shortcut: a quiz gets the daily's eight-question result, unranked; add a quiz result fixture when a screen shows one.
      return { ...completionResultFixture, sessionId, percentile: null };
    }
    // DLY-06: only the Global Daily has a rank. Any id this fake did not make is taken as one.
    const isDaily5 = sessionId.startsWith('session-daily5-');
    const fixture = isDaily5 ? daily5ResultFixture : completionResultFixture;
    // STK-03: the local date it was finished on.
    const creditedDate =
      completedOn?.(completion) ??
      /^session-(?:daily5-)?(\d{4}-\d{2}-\d{2})$/.exec(sessionId)?.[1] ??
      fixture.creditedDate;
    const dates = finishedDates();
    const isNewDay = !dates.includes(creditedDate);
    const before = progressOf(dateBefore?.(0) ?? creditedDate);
    const progress = credit(before, creditedDate, fixture.xpEarned, isNewDay);
    if (shorterStreak.includes(scenario) && isNewDay) progress.streak.current -= 2;
    ledger.set('progress', JSON.stringify(progress));
    if (isNewDay) ledger.set('finishedDates', JSON.stringify([...dates, creditedDate]));
    if (!isDaily5) ledger.set('globalDailyFinished', 'true');
    return { ...fixture, sessionId, creditedDate, progress };
  }

  function createSession(create: CreateSession): Session {
    // Each date its own session, so a day can be finished and the next one is new (DLY-02).
    switch (create.source) {
      case 'global_daily': {
        const id = `session-${create.date}`;
        const played = { ...completionResultFixture, sessionId: id, creditedDate: create.date };
        const result =
          ledgerOf(id).result ??
          (eightPlayed.includes(scenario) && create.date === dateBefore?.(0) ? played : undefined);
        const session = { ...globalDailySessionFixture, id, date: create.date };
        return result ? { ...session, status: 'completed', result } : session;
      }
      case 'daily_5': {
        const id = `session-daily5-${create.date}`;
        const played = { ...daily5ResultFixture, sessionId: id, creditedDate: create.date };
        const result =
          ledgerOf(id).result ?? (daily5Played.includes(scenario) ? played : undefined);
        if (!result) return { ...daily5SessionFixture, id, date: create.date };
        return { ...completedDaily5SessionFixture, id, date: create.date, result };
      }
      case 'quiz':
        return {
          ...quizSessionFixture,
          id: `session-quiz-${create.quizId}`,
          quizId: create.quizId,
          mode: create.mode,
        };
    }
  }

  function updateProfile(playerId: string, current: Profile, update: UpdateProfile): FakeAnswer {
    if (update.username === takenUsernameFixture) return refuse('username_taken');
    if (update.username === refusedUsernameFixture) return refuse('username_not_allowed');
    const updated: Profile = {
      ...current,
      ...update,
      usernameChosen: current.usernameChosen || update.username !== undefined,
    };
    profiles.set(playerId, updated);
    return { status: 200, body: updated };
  }

  function bodyOf(
    endpoint: Endpoint,
    player: Player | undefined,
    profile: Profile | undefined,
    { query = {}, body: sent }: FakeRequest,
  ): unknown {
    switch (endpoint.id) {
      case endpoints.getConfig.id: {
        const minimum = scenario === 'forcedUpdate' ? '999.0.0' : '0.0.0';
        return {
          ...configFixture,
          version: `fake-${scenario}`,
          minAppVersion: { ios: minimum, android: minimum },
        };
      }
      case endpoints.getMe.id:
        return player;
      case endpoints.updateMe.id: {
        const updated = { ...(player ?? playerFixture), ...(sent as UpdatePlayer) };
        players.set(updated.playerId, updated);
        goals.set(updated.playerId, updated.dailyGoal);
        return updated;
      }
      case endpoints.createSession.id:
        return createSession(sent as CreateSession);
      case endpoints.getProfile.id:
        return profile;
      case endpoints.checkUsername.id:
        if (query.username === takenUsernameFixture) return usernameTakenFixture;
        if (query.username === refusedUsernameFixture) return usernameNotAllowedFixture;
        return usernameAvailableFixture;
      case endpoints.listChallenges.id:
        return challengesOf(query.status as ChallengeStatus);
      case endpoints.getToday.id:
        return todayOf();
      case endpoints.getProgress.id: {
        const tier = goals.get(player?.playerId ?? '');
        const progress =
          tier === undefined
            ? progressOf()
            : { ...progressOf(), dailyGoal: { tier, target: gameRulesFixture.dailyGoal[tier] } };
        if (scenario !== 'goalMet' && scenario !== 'dayDone') return progress;
        return { ...progress, xp: { ...progress.xp, today: progress.dailyGoal.target + 10 } };
      }
      default:
        return fixtureFor(endpoint);
    }
  }

  function answer(endpoint: Endpoint, request: FakeRequest): FakeAnswer {
    const { params = {}, query = {}, body, token, ifNoneMatch } = request;
    if (
      refuses(endpoint.params, params) ||
      refuses(endpoint.query, query) ||
      refuses(endpoint.body, body)
    ) {
      return refuse('invalid_request');
    }
    if (endpoint.id === endpoints.authGuest.id) return guest(body as GuestRequest);

    const playerId = tokens.get(token ?? '') ?? '';
    const player = players.get(playerId);
    const profile = profiles.get(playerId);
    const refused = player === undefined || scenario === 'sessionExpired';
    if (endpoint.access === 'player' && refused) return refuse('unauthenticated');

    if (endpoint.id === endpoints.completeSession.id) {
      return complete(String(params.sessionId), body as Completion, request.idempotencyKey);
    }
    if (endpoint.id === endpoints.updateProfile.id && profile !== undefined) {
      return updateProfile(playerId, profile, body as UpdateProfile);
    }
    const success = {
      status: endpoint.success.status,
      body: bodyOf(endpoint, player, profile, request),
    };
    if (endpoint.caching !== 'etag') return success;
    // CI looks for `octoday-fake-server` in a production export (ADR 0122), so keep it in code that runs.
    const etag = `"octoday-fake-server-${scenario}"`;
    return ifNoneMatch === etag ? { status: 304, etag } : { ...success, etag };
  }

  return {
    /** What the caller waits before it hands a completion over, so nothing is credited until then. */
    sendMs: slowSends.includes(scenario) ? slowSendMs : 0,
    /** Each completion of a session that reached this fake, oldest first. */
    arrivals: (sessionId: string): readonly Arrival[] => ledgerOf(sessionId).arrivals,
    handle(endpoint: Endpoint, request: FakeRequest = {}): FakeAnswer {
      if (scenario === 'offline') return { offline: true };
      if (scenario === 'serverErrors') return refuse('internal_error');
      if (scenario === 'rateLimited') return refuse('rate_limited');
      const given = answer(endpoint, request);
      return scenario === 'slowNetwork' ? { ...given, delayMs: slowMs } : given;
    },
  };
}

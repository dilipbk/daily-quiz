import type * as z from 'zod';
import { sessionEvaluationSchema } from '../areas/sessions.ts';
import type { Endpoint } from '../endpoint.ts';
import { endpoints } from '../endpoints.ts';
import { errorCodes, problemSchema } from '../errors.ts';
import { playerQuestionItemSchema, toPlayerQuestionItem } from '../questions.ts';
import { gameRulesSchema } from '../rules.ts';
import { configFixture, gameRulesFixture } from './config.ts';
import {
  collectionPageFixture,
  collectionQuizPageFixture,
  domainsFixture,
  emptyQuizPageFixture,
  lastQuizPageFixture,
  quizFixture,
  quizPageFixture,
  quizParamsFixture,
  quizzesQueryFixture,
  topicFixture,
  warmUpQuizFixture,
} from './content.ts';
import {
  challengeFixtures,
  challengesQueryFixture,
  emptyChallengePageFixture,
  finishedChallengePageFixture,
  toPlayChallengePageFixture,
  waitingChallengePageFixture,
} from './challenges.ts';
import { globalDailySetFixture, globalSetParamsFixture } from './dailies.ts';
import {
  avatarFixture,
  chosenProfileFixture,
  deviceFixture,
  deviceParamsFixture,
  guestRequestFixture,
  guestResponseFixture,
  newPlayerProfileFixture,
  playerFixture,
  refusedUsernameFixture,
  takenUsernameFixture,
  updatedPlayerFixture,
  updatePlayerFixture,
  updateProfileFixture,
  usernameAvailableFixture,
  usernameNotAllowedFixture,
  usernameQueryFixture,
  usernameTakenFixture,
} from './identity.ts';
import { problemFixtures } from './problems.ts';
import {
  daily5ProgressFixture,
  firstDailyProgressFixture,
  frozenStreakProgressFixture,
  hundredDayStreakProgressFixture,
  newPlayerProgressFixture,
  progressQueryFixture,
  buildingProgressFixture,
  occasionalProgressFixture,
  regularPlayedProgressFixture,
  regularProgressFixture,
  returningProgressFixture,
} from './progress.ts';
import { questionFixtures, questionSetFixture } from './questions.ts';
import {
  completedDaily5SessionFixture,
  completedGlobalDailySessionFixture,
  completionFixture,
  completionResultFixture,
  createDaily5Fixture,
  createGlobalDailyFixture,
  createQuizFixture,
  daily5CompletionFixture,
  daily5ResultFixture,
  daily5SessionFixture,
  globalDailySessionFixture,
  quizSessionFixture,
  sessionParamsFixture,
  untimedSettingCompletionFixture,
  untimedSettingEvaluationFixture,
} from './sessions.ts';

import { todayFixtures } from './today.ts';

// Fixtures for every endpoint (roadmap, ENG-04): a value for each thing an endpoint takes and
// for what it answers, and a problem for every error code. They are data. Tests on both sides
// parse them, and the fake server answers with them (spec §19.6).

/** The part of an exchange a fixture is: something the client sends, or what the server answers. */
export type FixturePart = 'params' | 'query' | 'body' | 'response';

export interface Fixture {
  /** Unique: `endpoint.id/part`, with a label after it where an endpoint has several. */
  readonly name: string;
  /** The schema the value must parse with. For an endpoint's fixture, the endpoint's own. */
  readonly schema: z.ZodType;
  readonly value: unknown;
  /** The id of the endpoint this is a fixture of, when it is one. */
  readonly endpoint?: string;
  readonly part?: FixturePart;
}

/** A fixture for one part of an endpoint, checked against the schema the endpoint itself holds. */
function of(endpoint: Endpoint, part: FixturePart, value: unknown, label?: string): Fixture {
  const schema = part === 'response' ? endpoint.success.body : endpoint[part];
  if (schema === null) throw new Error(`The endpoint "${endpoint.id}" has no ${part}.`);

  return {
    name: [endpoint.id, part, ...(label === undefined ? [] : [label])].join('/'),
    schema,
    value,
    endpoint: endpoint.id,
    part,
  };
}

export const fixtures: readonly Fixture[] = [
  of(endpoints.getConfig, 'response', configFixture),

  of(endpoints.authGuest, 'body', guestRequestFixture),
  of(endpoints.authGuest, 'response', guestResponseFixture),
  of(endpoints.getMe, 'response', playerFixture),
  of(endpoints.updateMe, 'body', updatePlayerFixture),
  of(endpoints.updateMe, 'response', updatedPlayerFixture),
  of(endpoints.putDevice, 'params', deviceParamsFixture),
  of(endpoints.putDevice, 'body', deviceFixture),
  of(endpoints.getProfile, 'response', newPlayerProfileFixture, 'new-player'),
  of(endpoints.getProfile, 'response', chosenProfileFixture, 'chosen'),
  of(endpoints.updateProfile, 'body', updateProfileFixture),
  of(endpoints.updateProfile, 'body', { username: newPlayerProfileFixture.username }, 'keep-name'),
  of(endpoints.updateProfile, 'response', chosenProfileFixture),
  of(endpoints.checkUsername, 'query', usernameQueryFixture),
  of(endpoints.checkUsername, 'response', usernameAvailableFixture, 'available'),
  of(endpoints.checkUsername, 'response', usernameTakenFixture, 'taken'),
  of(endpoints.checkUsername, 'response', usernameNotAllowedFixture, 'not-allowed'),

  of(endpoints.getDomains, 'response', domainsFixture),
  of(endpoints.listQuizzes, 'query', quizzesQueryFixture),
  of(endpoints.listQuizzes, 'response', quizPageFixture, 'first-page'),
  of(endpoints.listQuizzes, 'response', lastQuizPageFixture, 'last-page'),
  of(endpoints.listQuizzes, 'response', emptyQuizPageFixture, 'empty'),
  of(endpoints.getQuiz, 'params', quizParamsFixture),
  of(endpoints.getQuiz, 'response', quizFixture),
  of(endpoints.getQuiz, 'response', warmUpQuizFixture, 'no-cover'),
  of(endpoints.getTopic, 'params', { topicSlug: topicFixture.slug }),
  of(endpoints.getTopic, 'response', topicFixture),
  of(endpoints.listCollections, 'query', { limit: 20 }),
  of(endpoints.listCollections, 'response', collectionPageFixture),
  of(endpoints.getCollection, 'params', {
    collectionSlug: collectionQuizPageFixture.collection.slug,
  }),
  of(endpoints.getCollection, 'query', { limit: 20 }),
  of(endpoints.getCollection, 'response', collectionQuizPageFixture),

  of(endpoints.getGlobalDailySet, 'params', globalSetParamsFixture),
  of(endpoints.getGlobalDailySet, 'response', globalDailySetFixture),

  of(endpoints.createSession, 'body', createGlobalDailyFixture, 'global-daily'),
  of(endpoints.createSession, 'body', createDaily5Fixture, 'daily-5'),
  of(endpoints.createSession, 'body', createQuizFixture, 'quiz'),
  of(endpoints.createSession, 'response', globalDailySessionFixture, 'global-daily-open'),
  of(
    endpoints.createSession,
    'response',
    completedGlobalDailySessionFixture,
    'global-daily-completed',
  ),
  of(endpoints.createSession, 'response', daily5SessionFixture, 'daily-5'),
  of(endpoints.createSession, 'response', completedDaily5SessionFixture, 'daily-5-completed'),
  of(endpoints.createSession, 'response', quizSessionFixture, 'quiz'),
  of(endpoints.completeSession, 'params', sessionParamsFixture),
  of(endpoints.completeSession, 'body', completionFixture),
  of(endpoints.completeSession, 'body', untimedSettingCompletionFixture, 'untimed-setting'),
  of(endpoints.completeSession, 'body', daily5CompletionFixture, 'daily-5'),
  of(endpoints.completeSession, 'response', completionResultFixture),
  of(endpoints.completeSession, 'response', daily5ResultFixture, 'daily-5'),

  of(endpoints.getProgress, 'query', progressQueryFixture),
  of(endpoints.getProgress, 'response', newPlayerProgressFixture, 'new-player'),
  of(endpoints.getProgress, 'response', firstDailyProgressFixture, 'first-daily'),
  of(endpoints.getProgress, 'response', hundredDayStreakProgressFixture, 'hundred-day-streak'),
  of(endpoints.getProgress, 'response', frozenStreakProgressFixture, 'frozen-streak'),
  of(endpoints.getProgress, 'response', daily5ProgressFixture, 'after-daily-5'),
  of(endpoints.getProgress, 'response', buildingProgressFixture, 'building'),
  of(endpoints.getProgress, 'response', occasionalProgressFixture, 'occasional'),
  of(endpoints.getProgress, 'response', returningProgressFixture, 'returning'),
  of(endpoints.getProgress, 'response', regularProgressFixture, 'regular'),
  of(endpoints.getProgress, 'response', regularPlayedProgressFixture, 'regular-played'),

  of(endpoints.getToday, 'query', progressQueryFixture),
  of(endpoints.getToday, 'response', todayFixtures.firstDay, 'first-day'),
  of(endpoints.getToday, 'response', todayFixtures.building, 'building'),
  of(endpoints.getToday, 'response', todayFixtures.regular, 'regular'),
  of(endpoints.getToday, 'response', todayFixtures.frozen, 'frozen'),
  of(endpoints.getToday, 'response', todayFixtures.occasional, 'occasional'),
  of(endpoints.getToday, 'response', todayFixtures.returning, 'returning'),

  of(endpoints.listChallenges, 'query', challengesQueryFixture),
  of(endpoints.listChallenges, 'response', toPlayChallengePageFixture, 'to-play'),
  of(endpoints.listChallenges, 'response', waitingChallengePageFixture, 'waiting'),
  of(endpoints.listChallenges, 'response', finishedChallengePageFixture, 'finished'),
  of(endpoints.listChallenges, 'response', emptyChallengePageFixture, 'empty'),

  ...errorCodes.map((code): Fixture => ({
    name: `problem/${code}`,
    schema: problemSchema,
    value: problemFixtures[code],
  })),

  { name: 'game-rules', schema: gameRulesSchema, value: gameRulesFixture },
  {
    name: 'session-evaluation/untimed-setting',
    schema: sessionEvaluationSchema,
    value: untimedSettingEvaluationFixture,
  },
  ...questionFixtures.map((question): Fixture => ({
    name: `player-question-item/${question.id}`,
    schema: playerQuestionItemSchema,
    value: toPlayerQuestionItem(question),
  })),
];

export {
  avatarFixture,
  buildingProgressFixture,
  challengeFixtures,
  challengesQueryFixture,
  chosenProfileFixture,
  completedDaily5SessionFixture,
  completedGlobalDailySessionFixture,
  completionFixture,
  completionResultFixture,
  configFixture,
  createDaily5Fixture,
  createGlobalDailyFixture,
  createQuizFixture,
  daily5CompletionFixture,
  daily5ProgressFixture,
  daily5ResultFixture,
  daily5SessionFixture,
  deviceFixture,
  deviceParamsFixture,
  domainsFixture,
  emptyChallengePageFixture,
  emptyQuizPageFixture,
  finishedChallengePageFixture,
  firstDailyProgressFixture,
  frozenStreakProgressFixture,
  gameRulesFixture,
  globalDailySessionFixture,
  globalDailySetFixture,
  globalSetParamsFixture,
  guestRequestFixture,
  guestResponseFixture,
  hundredDayStreakProgressFixture,
  lastQuizPageFixture,
  newPlayerProfileFixture,
  newPlayerProgressFixture,
  occasionalProgressFixture,
  regularPlayedProgressFixture,
  regularProgressFixture,
  playerFixture,
  problemFixtures,
  progressQueryFixture,
  questionFixtures,
  questionSetFixture,
  quizFixture,
  quizPageFixture,
  quizParamsFixture,
  quizSessionFixture,
  quizzesQueryFixture,
  refusedUsernameFixture,
  returningProgressFixture,
  sessionParamsFixture,
  takenUsernameFixture,
  todayFixtures,
  toPlayChallengePageFixture,
  untimedSettingCompletionFixture,
  untimedSettingEvaluationFixture,
  updatedPlayerFixture,
  updatePlayerFixture,
  updateProfileFixture,
  usernameAvailableFixture,
  usernameNotAllowedFixture,
  usernameQueryFixture,
  usernameTakenFixture,
  waitingChallengePageFixture,
  warmUpQuizFixture,
};

import { describe, expect, it } from 'vitest';
import * as fake from '../src/fake/index.ts';
import * as fixtures from '../src/fixtures/index.ts';
import * as contracts from '../src/index.ts';
import * as openapi from '../src/openapi.ts';

// What the four entry points of `@repo/contracts` export at run time. The app, the API and the
// fake server build on these names, so adding or removing one is a deliberate edit to these lists.

describe('public API', () => {
  it('@repo/contracts exports the schemas, the registry, the catalogue and the shared logic', () => {
    expect(Object.keys(contracts).sort()).toEqual([
      'accessLevels',
      'appVersionSchema',
      'areas',
      'assetOf',
      'audioAssetSchema',
      'avatarSchema',
      'challengeCodeSchema',
      'challengePageSchema',
      'challengeSchema',
      'challengesQuerySchema',
      'codeRenderingOf',
      'codeRenderingSchema',
      'codeTokenKinds',
      'collectionPageSchema',
      'collectionParamsSchema',
      'collectionQuizPageSchema',
      'collectionSchema',
      'completionResultSchema',
      'completionSchema',
      'configCoreSchema',
      'configSchema',
      'countSchema',
      'createSessionSchema',
      'cursorSchema',
      'dailyGoalTierSchema',
      'dailySetSchema',
      'defineEndpoint',
      'deviceParamsSchema',
      'deviceSchema',
      'domainSchema',
      'domainsSchema',
      'endpointList',
      'endpoints',
      'errorCatalog',
      'errorCodes',
      'gameRulesSchema',
      'globalSetParamsSchema',
      'guestRequestSchema',
      'guestResponseSchema',
      'headerNames',
      'httpsUrlSchema',
      'idSchema',
      'idempotencyKeySchema',
      'imageAssetSchema',
      'isErrorCode',
      'isoTimestampSchema',
      'localDateSchema',
      'localeSchema',
      'mathRenderingOf',
      'mathRenderingSchema',
      'maxPageSize',
      'maxSessionQuestions',
      'maxSvgLength',
      'mediaAssetSchema',
      'pageOf',
      'pageQuerySchema',
      'pageQueryShape',
      'platformSchema',
      'playModeSchema',
      'playerQuestionItemSchema',
      'playerSchema',
      'problemContentType',
      'problemOf',
      'problemSchema',
      'profileSchema',
      'progressQuerySchema',
      'progressSchema',
      'publishedQuestionSchema',
      'queryIntegerSchema',
      'questionSetSchema',
      'quizPageSchema',
      'quizParamsSchema',
      'quizSchema',
      'quizzesQuerySchema',
      'renderingsSchema',
      'sessionEvaluationSchema',
      'sessionItemsOf',
      'sessionParamsSchema',
      'sessionQuestionSchema',
      'sessionRulesSchema',
      'sessionSchema',
      'sessionSourceSchema',
      'sharedSchemas',
      'slugSchema',
      'streakStatusSchema',
      'svgProblem',
      'timeZoneSchema',
      'toPlayerQuestionItem',
      'todaySchema',
      'topicParamsSchema',
      'topicSchema',
      'unrenderedBlocks',
      'updatePlayerSchema',
      'updateProfileSchema',
      'usernameCheckSchema',
      'usernameQuerySchema',
      'usernameSchema',
      'utcOffsetMinutesSchema',
    ]);
  });

  it('@repo/contracts/fixtures exports the list and each fixture by name', () => {
    const names = Object.keys(fixtures);

    expect(names).toContain('fixtures');
    expect(names.filter((name) => name !== 'fixtures' && !name.endsWith('Fixture'))).toEqual([
      'challengeFixtures',
      'problemFixtures',
      'questionFixtures',
      'todayFixtures',
    ]);
    expect(names).toHaveLength(66);
  });

  it('@repo/contracts/openapi exports the generator and nothing else', () => {
    expect(Object.keys(openapi)).toEqual(['generateOpenApi']);
  });

  it('@repo/contracts/fake exports the fake server and its scenarios', () => {
    expect(Object.keys(fake).sort()).toEqual(['createFakeServer', 'scenarios']);
  });

  it('the main entry point does not carry the fixtures, the generator or the fake into the app', () => {
    expect(contracts).not.toHaveProperty('fixtures');
    expect(contracts).not.toHaveProperty('generateOpenApi');
    expect(contracts).not.toHaveProperty('createFakeServer');
  });
});

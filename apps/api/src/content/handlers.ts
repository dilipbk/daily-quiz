import type { endpoints } from '@repo/contracts';
import type { adminEndpoints } from '@repo/contracts/admin';
import { parseLocalDate } from '@repo/game-rules';
import type { Db } from '../db/client.ts';
import { adminRoleOf, staffOf } from '../http/access.ts';
import { ApiError } from '../http/problem.ts';
import type { Handlers } from '../http/route.ts';
import * as catalogue from './catalogue.ts';
import { ContentRefusal, type RefusalReason } from './refusal.ts';
import {
  approveVersion,
  dailyBody,
  editVersion,
  rejectVersion,
  retireItem,
  reviewQueue,
  reviewVersion,
  type PublishDeps,
} from './service.ts';

export type ContentHandlers = Pick<
  Handlers<typeof adminEndpoints>,
  | 'adminReviewQueue'
  | 'adminGetVersion'
  | 'adminApprove'
  | 'adminReject'
  | 'adminEdit'
  | 'adminRetire'
>;

const codes = {
  not_found: 'not_found',
  conflict: 'content_conflict',
  author: 'reviewer_is_author',
  refused: 'content_refused',
} as const satisfies Record<RefusalReason, string>;

/** A refusal leaves as its problem code, with its own words as the detail (ADR 0111). */
async function answering<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof ContentRefusal)) throw error;
    throw new ApiError(codes[error.reason], { detail: error.message.slice(0, 2000) });
  }
}

const todayAt = (nowMs: number) => parseLocalDate(new Date(nowMs).toISOString().slice(0, 10));

/** The review queue and its decisions. Who decides is the signed-in member of staff, always. */
export function contentHandlers(deps: PublishDeps): ContentHandlers {
  return {
    adminReviewQueue: async ({ query }) => ({ body: await reviewQueue(deps.db, query) }),
    adminGetVersion: ({ params: { kind, id, version }, nowMs }) =>
      answering(async () => ({
        body: await reviewVersion(deps.db, kind, id, Number(version), todayAt(nowMs)),
      })),
    adminApprove: ({ principal, params: { kind, id, version }, nowMs }) =>
      answering(async () => ({
        body: await approveVersion(deps, kind, {
          id,
          version: Number(version),
          reviewer: staffOf(principal).handle,
          today: todayAt(nowMs),
        }),
      })),
    adminReject: ({ principal, params: { kind, id, version }, body }) =>
      answering(async () => ({
        body: await rejectVersion(deps.db, kind, {
          ...body,
          id,
          version: Number(version),
          reviewer: staffOf(principal).handle,
        }),
      })),
    adminEdit: ({ principal, params: { kind, id }, body, nowMs }) =>
      answering(async () => ({
        body: await editVersion(deps.db, {
          kind,
          id,
          ...body,
          editor: staffOf(principal).handle,
          today: todayAt(nowMs),
        }),
      })),
    adminRetire: ({ principal, params: { kind, id } }) =>
      answering(async () => {
        await retireItem(deps.db, kind, id, adminRoleOf(principal).handle);
        return { body: undefined };
      }),
  };
}

export type CatalogueHandlers = Pick<
  Handlers<typeof endpoints>,
  'getDomains' | 'getTopic' | 'listQuizzes' | 'getQuiz' | 'listCollections' | 'getCollection'
>;

/** A body with its tag, or 404 for nothing. */
function answer<T>(body: T | undefined): { body: T; tag: string } {
  if (body === undefined) throw new ApiError('not_found');
  return { body, tag: catalogue.tagOf(body) };
}

/** The catalogue (ADR 0114): public reads, each one statement at most. */
export function catalogueHandlers(db: Db): CatalogueHandlers {
  const domains = answer(catalogue.domains);
  return {
    getDomains: () => domains,
    getTopic: ({ params }) => answer(catalogue.topic(params.topicSlug)),
    listQuizzes: async ({ query }) => answer(await catalogue.quizPage(db, query)),
    getQuiz: async ({ params }) => answer(await catalogue.quiz(db, params.quizId)),
    listCollections: async ({ query }) => answer(await catalogue.collectionPage(db, query)),
    getCollection: async ({ params, query }) =>
      answer(await catalogue.collectionQuizPage(db, params.collectionSlug, query)),
  };
}

export type DailyHandlers = Pick<Handlers<typeof endpoints>, 'getGlobalDailySet'>;

/** The Global Daily's body (ADR 0119): one read, the same for every caller, never changed. */
export function dailyHandlers(db: Db): DailyHandlers {
  return {
    getGlobalDailySet: async ({ params: { date, contentVersion } }) => {
      const body = await dailyBody(db, date, contentVersion);
      if (body === undefined) throw new ApiError('daily_not_available');
      return { body, tag: contentVersion };
    },
  };
}

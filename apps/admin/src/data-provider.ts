import { adminAuditLog, adminGetVersion, adminReviewQueue } from '@repo/contracts/admin';
import type { ContentVersion, ReviewQueue } from '@repo/contracts/admin';
import type { DataProvider } from 'react-admin';
import { call } from './api.ts';

type Versioned = Pick<ContentVersion, 'kind' | 'id' | 'version'>;

/** React Admin's id for a version of an item. */
export const recordId = (kind: string, slug: string, version: number) =>
  `${kind}.${slug}.${String(version)}`;

/** A version as a record: React Admin's `id` names the version, and `slug` is the item's id. */
const recordOf = <T extends Versioned>(version: T) => ({
  ...version,
  id: recordId(version.kind, version.id, version.version),
  slug: version.id,
});

export type QueueRecord = ReturnType<typeof recordOf<ReviewQueue['items'][number]>>;
export type VersionRecord = ReturnType<typeof recordOf<ContentVersion>>;

/** The cursor that opens each page of a list, by resource, filter and page size. */
const cursors = new Map<string, (string | undefined)[]>();

async function getList(
  resource: string,
  { pagination, filter }: Parameters<DataProvider['getList']>[1],
) {
  const { page = 1, perPage = 25 } = pagination ?? {};
  const key = JSON.stringify([resource, filter, perPage]);
  const opens = cursors.get(key) ?? [undefined];
  cursors.set(key, opens);
  const query = (at: number) => ({ ...(filter as object), limit: perPage, cursor: opens[at - 1] });
  // A page opened cold (a reload on page 3) is walked to from the last page whose cursor is known.
  for (let at = Math.min(page, opens.length); ; at += 1) {
    const list =
      resource === 'audit-log'
        ? await call(adminAuditLog, { query: query(at) })
        : await call(adminReviewQueue, { query: query(at) }).then((queue) => ({
            ...queue,
            items: queue.items.map(recordOf),
          }));
    if (list.nextCursor !== null) opens[at] = list.nextCursor;
    const last = list.nextCursor === null;
    if (at === page || last) {
      return {
        data: at === page ? list.items : [],
        pageInfo: { hasNextPage: at === page && !last, hasPreviousPage: page > 1 },
        ...('waiting' in list && { meta: { waiting: list.waiting } }),
      };
    }
  }
}

async function getOne(_resource: string, { id }: { id: unknown }) {
  const [kind = '', slug = '', version = ''] = String(id).split('.');
  return { data: recordOf(await call(adminGetVersion, { params: { kind, id: slug, version } })) };
}

/** The API's two lists and one version as React Admin reads them. Writes go through `call`. */
export const dataProvider = { getList, getOne } as unknown as DataProvider;

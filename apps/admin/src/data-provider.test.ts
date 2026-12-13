import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dataProvider } from './data-provider.ts';
import type { QueueRecord, VersionRecord } from './data-provider.ts';

const item = (id: string) => ({
  kind: 'question',
  id,
  version: 2,
  createdAt: '2026-12-13T08:00:00.000Z',
  domain: 'science',
  questionType: 'true_false',
  difficulty: 'easy',
});

/** A queue of five, served two at a time; the cursor is the index of the next item. */
const queue = ['a', 'b', 'c', 'd', 'e'].map(item);
let asked: string[];

beforeEach(() => {
  asked = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input) => {
      const url = new URL(input as string, 'http://console.test');
      asked.push(url.pathname + url.search);
      if (url.pathname === '/admin/audit-log') {
        return Promise.resolve(Response.json({ items: [], nextCursor: null }));
      }
      const from = Number(url.searchParams.get('cursor') ?? 0);
      const limit = Number(url.searchParams.get('limit'));
      return Promise.resolve(
        Response.json({
          items: queue.slice(from, from + limit),
          nextCursor: from + limit < queue.length ? String(from + limit) : null,
          waiting: queue.length,
        }),
      );
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const page = (number: number, filter = {}) =>
  dataProvider.getList<QueueRecord>('review-queue', {
    pagination: { page: number, perPage: 2 },
    sort: { field: 'id', order: 'ASC' },
    filter,
  });

describe('dataProvider', () => {
  it('lists the first page with no cursor and no total', async () => {
    const list = await page(1, { kind: 'question' });
    expect(asked).toEqual(['/admin/review-queue?kind=question&limit=2']);
    expect(list.data.map((record) => record.id)).toEqual(['question.a.2', 'question.b.2']);
    expect(list.data[0]).toMatchObject({ slug: 'a', kind: 'question', version: 2 });
    expect(list.total).toBeUndefined();
    expect(list.pageInfo).toEqual({ hasNextPage: true, hasPreviousPage: false });
    expect(list.meta).toEqual({ waiting: 5 });
  });

  it('opens the next page with the cursor the page before it answered', async () => {
    await page(1, { domain: 'science' });
    const second = await page(2, { domain: 'science' });
    expect(asked.at(-1)).toBe('/admin/review-queue?domain=science&limit=2&cursor=2');
    expect(second.data.map((record) => record.slug)).toEqual(['c', 'd']);
    expect(asked).toHaveLength(2);
  });

  it('walks to a page opened cold, and answers an empty page past the end', async () => {
    const third = await page(3, { kind: 'quiz' });
    expect(third.data.map((record) => record.slug)).toEqual(['e']);
    expect(third.pageInfo).toEqual({ hasNextPage: false, hasPreviousPage: true });
    expect(asked).toHaveLength(3);
    expect((await page(4, { kind: 'quiz' })).data).toEqual([]);
  });

  it('reads one version by its record id', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        ...item('a'),
        newestVersion: 2,
        editedBy: null,
        status: 'in_review',
        file: { id: 'a' },
        level: 'ready',
        issues: [],
        renderings: { media: [], math: [], code: [] },
        renderRefusal: null,
        publication: null,
        rejection: null,
        retiredAt: null,
      }),
    );
    const { data } = await dataProvider.getOne<VersionRecord>('review-queue', {
      id: 'question.a.2',
    });
    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe('/admin/content/question/a/versions/2');
    expect(data).toMatchObject({ id: 'question.a.2', slug: 'a', status: 'in_review' });
  });

  it('lists the audit log with its filters', async () => {
    await dataProvider.getList('audit-log', {
      pagination: { page: 1, perPage: 50 },
      sort: { field: 'id', order: 'DESC' },
      filter: { actor: 'ada', action: 'approve' },
    });
    expect(asked).toEqual(['/admin/audit-log?actor=ada&action=approve&limit=50']);
  });
});

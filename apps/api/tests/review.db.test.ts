import { fileURLToPath } from 'node:url';
import { loadContentFolder } from '@repo/content-tools/node';
import type { ContentVersion, ReviewQueue } from '@repo/contracts/admin';
import { parseLocalDate } from '@repo/game-rules';
import { Client } from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { importBank, liveQuestion } from '../src/content/index.ts';
import { createDb } from '../src/db/client.ts';
import {
  PASSWORD,
  adminApi,
  auditRows,
  signedIn,
  staffMember,
  type AdminApi,
} from './admin-support.ts';
import { expectAtMostQueries, inParallel, useTestDatabase } from './db/harness.ts';
import { problemIn } from './support.ts';

// The review queue and its three decisions (CMS-01): nothing publishes without a named reviewer,
// and every action is in the audit log.
const db = useTestDatabase();
const today = parseLocalDate('2026-12-09');
const content = fileURLToPath(new URL('../../../content', import.meta.url));

let api: AdminApi;
let rita: string;
let sam: string;
let ada: string;
/** The ids of the example questions the import stored, each used by one test. */
let questions: string[];

const versionPath = (id: string, version = 1, kind = 'question') =>
  `/admin/content/${kind}/${id}/versions/${String(version)}`;

async function versionOf(id: string, version = 1, kind = 'question'): Promise<ContentVersion> {
  const response = await api.send('GET', versionPath(id, version, kind), { cookie: rita });
  expect(response.status).toBe(200);
  return (await response.json()) as ContentVersion;
}

async function signInAll(): Promise<void> {
  rita = await signedIn(api, 'rita');
  sam = await signedIn(api, 'sam');
  ada = await signedIn(api, 'ada');
}

async function queue(query = ''): Promise<ReviewQueue> {
  const response = await api.send('GET', `/admin/review-queue${query}`, { cookie: rita });
  expect(response.status).toBe(200);
  return (await response.json()) as ReviewQueue;
}

const actionsOn = async (id: string): Promise<unknown[]> =>
  (await auditRows(db))
    .filter((row) => row.item_id === id)
    .map(({ actor, action, version }) => ({ actor, action, version }));

async function asOwner(sql: string): Promise<void> {
  const client = new Client({ connectionString: db.ownerUrl });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

beforeAll(async () => {
  for (const [handle, role] of [
    ['rita', 'reviewer'],
    ['sam', 'reviewer'],
    ['ada', 'admin'],
    ['example-drafter', 'reviewer'],
    ['example-checker', 'reviewer'],
  ] as const) {
    await staffMember(db, handle, role);
  }
  api = adminApi(db);
  await signInAll();
  const { added } = await importBank(createDb(db.pool), await loadContentFolder(content), today);
  questions = added.filter((item) => item.kind === 'question').map((item) => item.id);
  expect(questions.length).toBeGreaterThanOrEqual(8);
});

describe('GET /admin/review-queue', () => {
  it('ADM-01: lists every imported version that waits, oldest first, a page at a time', async () => {
    const all = await queue();
    expect(all.waiting).toBe(all.items.length);
    expect(all.nextCursor).toBeNull();
    expect(all.items.filter((item) => item.kind === 'question').map((item) => item.id)).toEqual(
      [...questions].sort(),
    );
    expect(all.items.find((item) => item.kind === 'question')).toEqual({
      kind: 'question',
      id: expect.any(String) as unknown,
      version: 1,
      createdAt: expect.any(String) as unknown,
      domain: expect.any(String) as unknown,
      questionType: expect.any(String) as unknown,
      difficulty: expect.any(String) as unknown,
    });

    const paged: string[] = [];
    let cursor: string | null = null;
    do {
      const page: ReviewQueue = await queue(
        `?limit=3${cursor === null ? '' : `&cursor=${cursor}`}`,
      );
      expect(page.waiting).toBe(all.waiting);
      paged.push(...page.items.map((item) => `${item.kind}/${item.id}`));
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(paged).toEqual(all.items.map((item) => `${item.kind}/${item.id}`));

    const quizzes = await queue('?kind=quiz');
    expect(quizzes.items.every((item) => item.kind === 'quiz')).toBe(true);
    const collections = await queue('?kind=collection');
    expect(collections.items).toMatchObject([
      { kind: 'collection', id: 'example-starter-quizzes', domain: null },
    ]);
    const dailies = await queue('?kind=daily');
    expect(dailies.items).toMatchObject([{ kind: 'daily', id: '2027-01-04', domain: null }]);
    expect(quizzes.waiting).toBe(
      all.waiting - questions.length - collections.waiting - dailies.waiting,
    );
  });

  it('refuses a cursor it did not make', async () => {
    const response = await api.send('GET', '/admin/review-queue?cursor=bm9uc2Vuc2U', {
      cookie: rita,
    });
    expect(response.status).toBe(400);
  });
});

describe('GET /admin/content/:kind/:id/versions/:version', () => {
  it('SAFE-07: shows the file with its key, sources and fact-check record, and what the checks say', async () => {
    const [id = ''] = questions;

    const version = await versionOf(id);

    expect(version).toMatchObject({
      kind: 'question',
      id,
      version: 1,
      newestVersion: 1,
      status: 'in_review',
      level: 'ready',
      editedBy: null,
      publication: null,
      rejection: null,
      retiredAt: null,
      renderRefusal: null,
    });
    expect(version.renderings).toEqual({
      math: expect.any(Array) as unknown,
      code: expect.any(Array) as unknown,
      media: [],
    });
    expect(Object.keys(version.file)).toEqual(
      expect.arrayContaining(['prompt', 'question', 'explanation', 'sources', 'factCheck']),
    );
    expect(version.issues.filter((issue) => issue.severity === 'error')).toEqual([]);
  });

  it('answers 404, in words, for a version that was never imported', async () => {
    const response = await api.send('GET', versionPath('no-such-question'), { cookie: rita });

    expect(response.status).toBe(404);
    expect((await problemIn(response)).detail).toContain('no-such-question');
  });
});

describe('approve', () => {
  it('DLY-08: publishes under the signed-in reviewer, takes the version off the queue and records it', async () => {
    const id = questions[1] ?? '';

    const response = await api.send('POST', `${versionPath(id)}/approve`, { cookie: rita });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ reviewer: 'rita', at: expect.any(String) as unknown });
    expect(await liveQuestion(createDb(db.pool), id)).toMatchObject({ id, version: 1 });
    expect(await versionOf(id)).toMatchObject({
      status: 'published',
      publication: { reviewer: 'rita' },
    });
    expect((await queue()).items.map((item) => item.id)).not.toContain(id);
    expect(await actionsOn(id)).toEqual([{ actor: 'rita', action: 'approve', version: 1 }]);
  });

  it('ADR 0114: a collection is read and decided like any version, and refused while its quiz waits', async () => {
    const path = '/admin/content/collection/example-starter-quizzes/versions/1';

    const read = await api.send('GET', path, { cookie: rita });
    expect(await read.json()).toMatchObject({
      kind: 'collection',
      status: 'in_review',
      level: 'ready',
      issues: [],
      file: { slug: 'example-starter-quizzes', quizzes: ['example-science-warm-up'] },
    });

    const response = await api.send('POST', `${path}/approve`, { cookie: rita });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: 'content_refused',
      detail: expect.stringContaining('example-science-warm-up') as unknown,
    });
  });

  it('a body cannot name the reviewer: an unknown field is refused', async () => {
    const id = questions[2] ?? '';

    const response = await api.send('POST', `${versionPath(id)}/reject`, {
      cookie: rita,
      body: { reason: 'unclear', reviewer: 'ada' },
    });

    expect(response.status).toBe(400);
    expect((await versionOf(id)).status).toBe('in_review');
  });

  it.each(['example-drafter', 'example-checker'])(
    'EG-02: refuses %s, who is named in the file',
    async (who) => {
      const id = questions[2] ?? '';
      const cookie = await signedIn(api, who);

      const response = await api.send('POST', `${versionPath(id)}/approve`, { cookie });

      expect(response.status).toBe(409);
      expect((await problemIn(response)).code).toBe('reviewer_is_author');
      expect(await actionsOn(id)).toEqual([]);
    },
  );

  it('two reviewers approving at once make one publication and one audit row', async () => {
    const id = questions[2] ?? '';

    const responses = await inParallel(2, (i) =>
      api.send('POST', `${versionPath(id)}/approve`, { cookie: [rita, sam][i] }),
    );

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const [first, second] = await Promise.all(responses.map((r) => r.json()));
    expect(first).toEqual(second);
    expect(await actionsOn(id)).toHaveLength(1);
  });

  it('an action and its audit row are stored together or not at all', async () => {
    const id = questions[3] ?? '';
    const { file } = await versionOf(id);
    const changed = {
      ...file,
      explanation: [
        ...(file.explanation as unknown[]),
        { type: 'paragraph', children: [{ type: 'text', text: 'Never stored.' }] },
      ],
    };
    await asOwner(
      `ALTER TABLE admin_audit_log ADD CONSTRAINT forced_failure
       CHECK (action NOT IN ('approve', 'reject', 'edit', 'retire')) NOT VALID`,
    );
    try {
      const calls: [string, string, unknown?][] = [
        [rita, `${versionPath(id)}/approve`],
        [rita, `${versionPath(id)}/reject`, { reason: 'other' }],
        [rita, `/admin/content/question/${id}/versions`, { file: changed, baseVersion: 1 }],
        [ada, `/admin/content/question/${id}/retire`],
      ];
      for (const [cookie, path, body] of calls) {
        expect((await api.send('POST', path, { cookie, body })).status).toBe(500);
      }
    } finally {
      await asOwner(`ALTER TABLE admin_audit_log DROP CONSTRAINT forced_failure`);
    }

    expect(await versionOf(id)).toMatchObject({
      status: 'in_review',
      newestVersion: 1,
      publication: null,
      rejection: null,
      retiredAt: null,
    });
  });
});

describe('reject', () => {
  it('records who turned the version down and why, and it can no longer be approved', async () => {
    const id = questions[3] ?? '';
    const reject = () =>
      api.send('POST', `${versionPath(id)}/reject`, {
        cookie: sam,
        body: { reason: 'inaccurate', note: 'The source says otherwise.' },
      });

    const first = await reject();
    const again = await reject();

    expect([first.status, again.status]).toEqual([200, 200]);
    expect(await again.json()).toEqual(await first.json());
    expect(await versionOf(id)).toMatchObject({
      status: 'rejected',
      rejection: { reviewer: 'sam', reason: 'inaccurate', note: 'The source says otherwise.' },
    });
    expect((await queue()).items.map((item) => item.id)).not.toContain(id);
    const approve = await api.send('POST', `${versionPath(id)}/approve`, { cookie: rita });
    expect(approve.status).toBe(409);
    expect((await problemIn(approve)).code).toBe('content_conflict');
    expect(await actionsOn(id)).toEqual([{ actor: 'sam', action: 'reject', version: 1 }]);
  });

  it('an approve racing a reject leaves exactly one decision', async () => {
    const id = questions[4] ?? '';

    const responses = await inParallel(2, (i) =>
      api.send('POST', `${versionPath(id)}/${i === 0 ? 'approve' : 'reject'}`, {
        cookie: rita,
        ...(i === 0 ? {} : { body: { reason: 'other' } }),
      }),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await actionsOn(id)).toHaveLength(1);
    const { publication, rejection } = await versionOf(id);
    expect([publication, rejection].filter((decision) => decision !== null)).toHaveLength(1);
  });
});

describe('edit', () => {
  const edited = async (id: string, change: (file: Record<string, unknown>) => unknown) => ({
    file: change((await versionOf(id)).file),
    baseVersion: 1,
  });
  const note = (text: string) => ({ type: 'paragraph', children: [{ type: 'text', text }] });
  const withBlock = (block: unknown) => (file: Record<string, unknown>) => ({
    ...file,
    explanation: [...(file.explanation as unknown[]), block],
  });

  it('ADM-01: stores the edit as the next version under its editor, who may then approve it', async () => {
    const id = questions[5] ?? '';
    const body = await edited(id, withBlock(note('It is also the fourth planet from the Sun.')));

    const response = await api.send('POST', `/admin/content/question/${id}/versions`, {
      cookie: rita,
      body,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ version: 2, added: true });
    expect(await versionOf(id, 2)).toMatchObject({
      status: 'in_review',
      editedBy: 'rita',
      level: 'ready',
    });
    expect((await versionOf(id, 1)).status).toBe('superseded');
    const old = await api.send('POST', `${versionPath(id, 1)}/approve`, { cookie: sam });
    expect((await problemIn(old)).code).toBe('content_conflict');
    const own = await api.send('POST', `${versionPath(id, 2)}/approve`, { cookie: rita });
    expect(own.status).toBe(200);
    expect(await actionsOn(id)).toEqual([
      { actor: 'rita', action: 'edit', version: 2 },
      { actor: 'rita', action: 'approve', version: 2 },
    ]);
  });

  it('the same edit sent twice at once, and once more later, adds one version', async () => {
    const id = questions[6] ?? '';
    const body = await edited(id, withBlock(note('One more sentence.')));
    const send = () =>
      api.send('POST', `/admin/content/question/${id}/versions`, { cookie: sam, body });

    const responses = await inParallel(2, send);
    const later = await send();

    const answers = await Promise.all([...responses, later].map((r) => r.json()));
    expect(answers.filter((answer) => (answer as { added: boolean }).added)).toHaveLength(1);
    expect(answers.map((answer) => (answer as { version: number }).version)).toEqual([2, 2, 2]);
    expect(await actionsOn(id)).toEqual([{ actor: 'sam', action: 'edit', version: 2 }]);
  });

  it.each([
    ['an image with no alt text', { type: 'image', assetId: 'a-picture', alt: '' }, 'alt'],
    [
      'a clip with no transcript',
      { type: 'audio', assetId: 'a-clip', transcript: '' },
      'transcript',
    ],
  ])('A11Y-10: refuses %s', async (_name, block, field) => {
    const id = questions[7] ?? '';
    const body = await edited(id, withBlock(block));

    const response = await api.send('POST', `/admin/content/question/${id}/versions`, {
      cookie: rita,
      body,
    });

    expect(response.status).toBe(422);
    const problem = await problemIn(response);
    expect(problem.code).toBe('content_refused');
    expect(problem.detail).toMatch(new RegExp(`explanation\\.\\d+\\.${field}: `));
    expect((await versionOf(id)).newestVersion).toBe(1);
  });

  it('SAFE-07: refuses an edit made from a version that is no longer the newest', async () => {
    const id = questions[6] ?? '';
    const stale = await edited(id, withBlock(note('Written without seeing version 2.')));

    const response = await api.send('POST', `/admin/content/question/${id}/versions`, {
      cookie: rita,
      body: stale,
    });

    expect(response.status).toBe(409);
    expect((await problemIn(response)).code).toBe('content_conflict');
    expect((await versionOf(id)).newestVersion).toBe(2);
  });

  it('EG-53: refuses to approve a version whose check-by date has come', async () => {
    const id = questions[6] ?? '';
    const { file } = await versionOf(id, 2);
    const dated = await api.send('POST', `/admin/content/question/${id}/versions`, {
      cookie: sam,
      body: { file: { ...file, checkBy: '2026-12-20' }, baseVersion: 2 },
    });
    expect(await dated.json()).toEqual({ version: 3, added: true });
    const later = adminApi(db);
    later.advance(30 * 24 * 60 * 60 * 1000);

    const response = await later.send('POST', `${versionPath(id, 3)}/approve`, {
      cookie: await signedIn(later, 'rita'),
    });
    // By that clock every open session had ended, so the sign-in deleted them (ADR 0141).
    await later.settled();
    await signInAll();

    expect(response.status).toBe(422);
    const problem = await problemIn(response);
    expect(problem.code).toBe('content_refused');
    expect(problem.detail).toContain('checkBy');
    expect((await versionOf(id, 3)).publication).toBeNull();
  });

  it('EG-02: refuses an edit that changes who drafted or checked the file', async () => {
    const id = questions[7] ?? '';
    const send = async (change: (file: Record<string, unknown>) => unknown) => {
      const response = await api.send('POST', `/admin/content/question/${id}/versions`, {
        cookie: rita,
        body: await edited(id, change),
      });
      return [response.status, (await problemIn(response)).detail];
    };

    expect(
      await send((file) => ({ ...file, drafter: { ...(file.drafter as object), person: 'sam' } })),
    ).toEqual([422, expect.stringContaining('drafter') as unknown]);
    expect(
      await send((file) => ({
        ...file,
        factCheck: {
          ...(file.factCheck as object),
          checker: { ...(file.factCheck as { checker: object }).checker, person: 'sam' },
        },
      })),
    ).toEqual([422, expect.stringContaining('fact-check') as unknown]);
    expect((await versionOf(id)).newestVersion).toBe(1);
  });

  it('refuses a file that names another id, and an item that does not exist', async () => {
    const id = questions[7] ?? '';
    const renamed = await edited(id, (file) => ({ ...file, id: 'another-id' }));

    const wrongId = await api.send('POST', `/admin/content/question/${id}/versions`, {
      cookie: rita,
      body: renamed,
    });
    const noItem = await api.send('POST', `/admin/content/question/another-id/versions`, {
      cookie: rita,
      body: renamed,
    });

    expect([wrongId.status, noItem.status]).toEqual([422, 404]);
  });
});

describe('retire', () => {
  it('is the admin role’s alone, is recorded once, and nothing un-retires', async () => {
    const id = questions[7] ?? '';
    const retire = (cookie: string) =>
      api.send('POST', `/admin/content/question/${id}/retire`, { cookie });

    expect((await retire(rita)).status).toBe(403);
    expect([(await retire(ada)).status, (await retire(ada)).status]).toEqual([204, 204]);

    expect(await versionOf(id)).toMatchObject({ status: 'retired' });
    expect((await queue()).items.map((item) => item.id)).not.toContain(id);
    const approve = await api.send('POST', `${versionPath(id)}/approve`, { cookie: rita });
    expect((await problemIn(approve)).code).toBe('content_conflict');
    expect(await actionsOn(id)).toEqual([{ actor: 'ada', action: 'retire', version: null }]);
    const { file } = await versionOf(id);
    const edit = await api.send('POST', `/admin/content/question/${id}/versions`, {
      cookie: rita,
      body: {
        file: {
          ...file,
          explanation: [
            ...(file.explanation as unknown[]),
            { type: 'paragraph', children: [{ type: 'text', text: 'Too late.' }] },
          ],
        },
        baseVersion: 1,
      },
    });
    expect((await problemIn(edit)).code).toBe('content_conflict');
    const unretire = await api.send('POST', `/admin/content/question/${id}/unretire`, {
      cookie: ada,
    });
    expect(unretire.status).toBe(404);
    const missing = await api.send('POST', '/admin/content/question/no-such/retire', {
      cookie: ada,
    });
    expect(missing.status).toBe(404);
  });
});

describe('GET /admin/audit-log', () => {
  it('is the admin role’s alone, newest first, a page at a time, filtered by action', async () => {
    expect((await api.send('GET', '/admin/audit-log', { cookie: rita })).status).toBe(403);

    const first = await api.send('GET', '/admin/audit-log?limit=2', { cookie: ada });
    const page = (await first.json()) as { items: { id: string }[]; nextCursor: string };
    const second = await api.send('GET', `/admin/audit-log?limit=2&cursor=${page.nextCursor}`, {
      cookie: ada,
    });
    const next = (await second.json()) as { items: { id: string }[] };

    const ids = [...page.items, ...next.items].map((item) => item.id);
    expect(ids).toHaveLength(4);
    expect(ids).toEqual([...ids].sort().reverse());
    const retired = await api.send('GET', '/admin/audit-log?action=retire', { cookie: ada });
    expect(((await retired.json()) as { items: unknown[] }).items).toEqual([
      expect.objectContaining({ actor: 'ada', action: 'retire', kind: 'question' }),
    ]);
  });
});

describe('every admin endpoint', () => {
  const calls: [string, string, unknown?][] = [
    ['GET', '/admin/session'],
    ['DELETE', '/admin/session'],
    ['GET', '/admin/review-queue'],
    ['GET', versionPath('x')],
    ['POST', `${versionPath('x')}/approve`],
    ['POST', `${versionPath('x')}/reject`, { reason: 'other' }],
    ['POST', '/admin/content/question/x/versions', { file: {}, baseVersion: 1 }],
    ['POST', '/admin/content/question/x/retire'],
    ['GET', '/admin/audit-log'],
  ];

  it.each(calls)('%s %s refuses someone not signed in', async (method, path, body) => {
    const response = await api.send(method, path, { body });
    expect(response.status).toBe(401);
  });

  it('stays inside its query budget (roadmap §7)', async () => {
    const id = questions[0] ?? '';
    const budget = (max: number, method: string, path: string, body?: unknown) =>
      expectAtMostQueries(db, max, async () => {
        const response = await api.send(method, path, { cookie: ada, body });
        await api.settled();
        return response;
      });

    await budget(1, 'GET', '/admin/session');
    await budget(3, 'GET', '/admin/review-queue');
    await budget(2, 'GET', versionPath(id));
    await budget(2, 'GET', '/admin/audit-log');
    const { file } = await versionOf(id);
    await budget(8, 'POST', `/admin/content/question/${id}/versions`, { file, baseVersion: 1 });
    // The cookie's session, the counted attempt in its transaction, the member, the session. Then
    // the sweep of expired sessions, which the answer doesn't wait for (ADR 0141).
    await budget(12, 'POST', '/admin/session', { handle: 'ada', password: PASSWORD });
    // The session, the read before rendering, six in the transaction, the answer's read.
    expect((await budget(9, 'POST', `${versionPath(id)}/approve`)).status).toBe(200);
    await budget(7, 'POST', `${versionPath(id)}/reject`, { reason: 'other' });
    await budget(6, 'POST', `/admin/content/question/${id}/retire`);
  });
});

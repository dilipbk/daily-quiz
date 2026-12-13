// A stand-in for the admin API in the screen tests: a queue of versions held in memory.
import { questionFixtures } from '@repo/contracts/fixtures';
import { vi } from 'vitest';
import { parse } from 'yaml';
import bloodYaml from '../../../../content/questions/science/example-blood-color-in-veins.yaml?raw';
import galaxyYaml from '../../../../content/questions/science/example-home-galaxy.yaml?raw';
import meridianYaml from '../../../../content/questions/geography/example-prime-meridian.yaml?raw';

const example = (text: string) => parse(text) as Record<string, unknown>;

const math = questionFixtures.find((question) => question.id === 'q-solve-for-x')?.renderings
  .math[0];
if (math === undefined) throw new Error('The math fixture is gone.');

const meridian = example(meridianYaml);
export const files = [
  {
    ...meridian,
    prompt: [
      { type: 'paragraph', children: [{ type: 'text', text: meridian.prompt }] },
      { type: 'math', latex: math.latex },
    ],
  },
  example(bloodYaml),
  example(galaxyYaml),
] as { id: string; domain: string; question: { type: string }; difficulty: string }[];

const problem = (status: number, code: string, detail: string) =>
  Response.json({ type: `/problems/${code}`, title: code, status, code, detail }, { status });

export interface Request {
  method: string;
  path: string;
  body: unknown;
}

/** Stubs `fetch`. `refuse` answers a request itself; anything it leaves gets the fake's answer. */
export function fakeApi(refuse: (request: Request) => Response | undefined = () => undefined) {
  const waiting = files.map((file) => ({ file, version: 2 }));
  const requests: Request[] = [];
  const itemOf = ({ file, version }: (typeof waiting)[number]) => ({
    kind: 'question',
    id: file.id,
    version,
    createdAt: '2026-12-13T08:00:00.000Z',
    domain: file.domain,
    questionType: file.question.type,
    difficulty: file.difficulty,
  });
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const { pathname, searchParams } = new URL(input as string, 'http://console.test');
      const request = {
        method: init?.method ?? 'GET',
        path: pathname,
        body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      };
      requests.push(request);
      const refused = refuse(request);
      if (refused !== undefined) return Promise.resolve(refused);
      if (pathname === '/admin/session') {
        return Promise.resolve(
          Response.json({ handle: 'ada', role: 'admin', expiresAt: '2026-12-13T20:00:00.000Z' }),
        );
      }
      if (pathname === '/admin/review-queue') {
        const limit = Number(searchParams.get('limit'));
        return Promise.resolve(
          Response.json({
            items: waiting.slice(0, limit).map(itemOf),
            nextCursor: null,
            waiting: waiting.length,
          }),
        );
      }
      const [, , , , id, , version, action] = pathname.split('/');
      const at = waiting.findIndex((held) => held.file.id === id);
      const held = waiting[at];
      if (held === undefined) return Promise.resolve(problem(404, 'not_found', 'No such item.'));
      if (request.method === 'GET') {
        return Promise.resolve(
          Response.json({
            ...itemOf(held),
            version: Number(version),
            newestVersion: held.version,
            editedBy: null,
            status: Number(version) === held.version ? 'in_review' : 'superseded',
            file: held.file,
            level: 'ready',
            issues: [],
            renderings: { media: [], math: [math], code: [] },
            renderRefusal: null,
            publication: null,
            rejection: null,
            retiredAt: null,
          }),
        );
      }
      if (action === undefined) {
        const edit = request.body as { file: (typeof files)[number] };
        waiting[at] = { file: edit.file, version: held.version + 1 };
        return Promise.resolve(Response.json({ version: held.version + 1, added: true }));
      }
      waiting.splice(at, 1);
      return Promise.resolve(Response.json({ reviewer: 'ada', at: '2026-12-13T09:00:00.000Z' }));
    }),
  );
  return {
    requests,
    writes: () => requests.filter((request) => request.method !== 'GET'),
    /** Another reviewer's edit: the item gains a version. */
    supersede: (id: string) => {
      const held = waiting.find((entry) => entry.file.id === id);
      if (held !== undefined) held.version += 1;
    },
  };
}

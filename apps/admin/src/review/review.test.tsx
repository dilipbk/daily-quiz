import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TestMemoryRouter } from 'react-admin';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../app.tsx';
import { stringify } from 'yaml';
import { fakeApi, files } from './fake-api.ts';

const [meridian, blood, galaxy] = files.map((file) => file.id) as [string, string, string];

function open(id = meridian) {
  render(
    <TestMemoryRouter initialEntries={[`/review-queue/question.${id}.2/show`]}>
      <App />
    </TestMemoryRouter>,
  );
}
const opened = (id: string) => screen.findByRole('heading', { level: 1, name: new RegExp(id) });
/** Waits for the version, then past the half second its keys are ignored for. */
async function reviewing(id: string) {
  await opened(id);
  await act(() => vi.advanceTimersByTime(500));
}
const approvable = () =>
  waitFor(() => {
    expect(screen.getByRole('button', { name: /Approve/ })).toHaveProperty('disabled', false);
  });
const press = (key: string, target: Element = document.body) => fireEvent.keyDown(target, { key });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'performance'], now: new Date('2026-12-13T09:00:00Z') });
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the review screen', () => {
  it('ADM-01, SAFE-07: shows the prompt, the options with the key marked, the explanation, the sources and the fact-check record', async () => {
    fakeApi();
    open();
    await reviewing(meridian);

    expect(screen.getByText(/Which part of London has the observatory/)).toBeDefined();
    const options = within(screen.getByRole('list', { name: 'Options' })).getAllByRole('listitem');
    expect(options.map((option) => option.textContent)).toEqual([
      'Westminster',
      'Kensington',
      'GreenwichKey',
      'Camden',
    ]);
    expect(screen.getByText(/defined by the Airy Transit Circle/)).toBeDefined();
    const source = screen.getByRole('link', { name: /Royal Museums Greenwich: What is/ });
    expect(source.getAttribute('href')).toBe(
      'https://www.rmg.co.uk/stories/time/greenwich-mean-time-gmt',
    );
    const record = screen.getByRole('region', { name: 'Fact-check record' });
    expect(record.textContent).toContain('Pass');
    expect(record.textContent).toContain('example-checker');
    expect(record.textContent).toContain('In 1884 the Greenwich Meridian was recommended');
  });

  it('opens from a row of the queue', async () => {
    fakeApi();
    render(
      <TestMemoryRouter initialEntries={['/review-queue']}>
        <App />
      </TestMemoryRouter>,
    );
    fireEvent.click(await screen.findByText(blood));
    await reviewing(blood);
    expect(screen.getByText(/Human blood is blue/)).toBeDefined();
  });

  it('SEC-08: draws math as an image of the server’s SVG, never as markup', async () => {
    fakeApi();
    open();
    await reviewing(meridian);

    const formula = screen.getByRole('img', { name: /2x \+ 6 = 20|2 x plus 6 equals 20/i });
    expect(formula.getAttribute('src')).toMatch(/^data:image\/svg\+xml,%3Csvg/);
    expect(document.querySelector('main svg path[data-c]')).toBeNull();
  });

  it('ADM-01: approves on A and loads the next item', async () => {
    const api = fakeApi();
    open();
    await reviewing(meridian);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Approve/ })).toHaveProperty('disabled', false);
    });

    press('a');
    await reviewing(blood);
    expect(api.writes()).toEqual([
      expect.objectContaining({
        method: 'POST',
        path: `/admin/content/question/${meridian}/versions/2/approve`,
      }),
    ]);
  });

  it.each([
    ['a double-tap of A', () => press('a')],
    [
      'a double-click of Approve',
      () => fireEvent.click(screen.getByRole('button', { name: /Approve/ })),
    ],
  ])('ADM-01: %s approves one version, never the next one unread', async (_, approve) => {
    const api = fakeApi();
    open();
    await reviewing(meridian);
    await approvable();

    approve();
    await opened(blood);
    await approvable();
    approve();
    expect(api.writes()).toHaveLength(1);

    await act(() => vi.advanceTimersByTime(500));
    approve();
    await opened(galaxy);
    expect(api.writes()).toHaveLength(2);
  });

  it('ADM-01: rejects on R with a reason, then returns to the queue when nothing waits', async () => {
    const api = fakeApi();
    open();
    for (const id of [meridian, blood, galaxy]) {
      await reviewing(id);
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Reject/ })).toHaveProperty('disabled', false);
      });
      if (id !== galaxy) press('a');
    }

    press('r');
    const dialog = await screen.findByRole('dialog', { name: 'Reject this version' });
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Unclear' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Note/ }), {
      target: { value: 'Two options fit.' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));

    await screen.findByText('Nothing is waiting for review.');
    expect(api.writes().at(-1)).toEqual({
      method: 'POST',
      path: `/admin/content/question/${galaxy}/versions/2/reject`,
      body: { reason: 'unclear', note: 'Two options fit.' },
    });
  });

  it('ADM-01: goes on to the item after this one, past an older one left undecided', async () => {
    fakeApi();
    open(blood);
    await reviewing(blood);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Approve/ })).toHaveProperty('disabled', false);
    });

    press('a');
    await reviewing(galaxy);
  });

  it('ADM-01: returns to the queue after the last item, not to an older one left undecided', async () => {
    const api = fakeApi();
    open(galaxy);
    await reviewing(galaxy);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Approve/ })).toHaveProperty('disabled', false);
    });

    press('a');
    await waitFor(() => {
      expect(api.writes()).toHaveLength(1);
    });
    expect(await screen.findByText(blood)).toBeDefined();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('ADM-01: returns to the queue from a waiting version that is not on the page read', async () => {
    const page = files.slice(0, 2).map((file) => ({
      kind: 'question',
      id: file.id,
      version: 2,
      createdAt: '2026-12-13T08:00:00.000Z',
      domain: file.domain,
      questionType: file.question.type,
      difficulty: file.difficulty,
    }));
    const api = fakeApi(({ path }) =>
      path === '/admin/review-queue'
        ? Response.json({ items: page, nextCursor: null, waiting: 3 })
        : undefined,
    );
    open(galaxy);
    await reviewing(galaxy);
    await approvable();

    press('a');
    await waitFor(() => {
      expect(api.writes()).toHaveLength(1);
    });
    expect(await screen.findByText(blood)).toBeDefined();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('offers the next waiting version on one that is no longer in review', async () => {
    fakeApi();
    render(
      <TestMemoryRouter initialEntries={[`/review-queue/question.${meridian}.1/show`]}>
        <App />
      </TestMemoryRouter>,
    );
    await reviewing(meridian);
    expect(screen.getByRole('button', { name: /Approve/ })).toHaveProperty('disabled', true);

    fireEvent.click(await screen.findByRole('button', { name: 'Next waiting version' }));
    await screen.findByRole('heading', { level: 1, name: new RegExp(`${meridian}, version 2`) });
  });

  it('ignores a held key, a key with a modifier and a key typed into a field', async () => {
    const api = fakeApi();
    open();
    await reviewing(meridian);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Approve/ })).toHaveProperty('disabled', false);
    });

    fireEvent.keyDown(document.body, { key: 'a', repeat: true });
    fireEvent.keyDown(document.body, { key: 'a', metaKey: true });
    press('e');
    const editor = await screen.findByRole('dialog', { name: /Edit/ });
    press('a', within(editor).getByRole('textbox', { name: 'The file, as YAML' }));
    expect(api.writes()).toEqual([]);
  });

  it('shows a refusal beside the actions and keeps the item open', async () => {
    fakeApi(({ path }) =>
      path.endsWith('/approve')
        ? Response.json(
            {
              type: '/problems/reviewer_is_author',
              title: 'Refused',
              status: 409,
              code: 'reviewer_is_author',
              detail: 'ada drafted this question.',
            },
            { status: 409 },
          )
        : undefined,
    );
    open();
    await reviewing(meridian);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Approve/ })).toHaveProperty('disabled', false);
    });

    fireEvent.click(screen.getByRole('button', { name: /Approve/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('ada drafted this question.');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(meridian);
  });

  it('moves on when another reviewer decided the version meanwhile', async () => {
    let refused = false;
    fakeApi(({ path }) => {
      if (!path.endsWith('/approve') || refused) return undefined;
      refused = true;
      return Response.json(
        {
          type: '/problems/content_conflict',
          title: 'Conflict',
          status: 409,
          code: 'content_conflict',
          detail: 'Already rejected.',
        },
        { status: 409 },
      );
    });
    open();
    await reviewing(meridian);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Approve/ })).toHaveProperty('disabled', false);
    });

    press('a');
    await reviewing(blood);
    expect(await screen.findByText('Already rejected.')).toBeDefined();
  });
});

describe('the editor', () => {
  const edit = async () => {
    await reviewing(meridian);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Edit/ })).toHaveProperty('disabled', false);
    });
    press('e');
    const editor = await screen.findByRole('dialog', { name: /Edit/ });
    const text = within(editor).getByRole<HTMLTextAreaElement>('textbox', {
      name: 'The file, as YAML',
    });
    const save = within(editor).getByRole<HTMLButtonElement>('button', { name: 'Save' });
    return { editor, text, save };
  };

  it('A11Y-10: disables Save while an issue keeps the file below ready, and names the issue', async () => {
    fakeApi();
    open();
    const { editor, text, save } = await edit();
    expect(text.value).toContain('correctOptionId: c');
    expect(save.disabled).toBe(false);

    fireEvent.change(text, { target: { value: text.value.replace(/^factCheck:[\s\S]*$/m, '') } });
    expect(save.disabled).toBe(true);
    expect(within(editor).getByRole('list', { name: 'Issues' }).textContent).toMatch(/fact/i);

    fireEvent.change(text, { target: { value: 'id: [unclosed' } });
    expect(save.disabled).toBe(true);
  });

  it('A11Y-10: an image with no alt text disables Save and is named', async () => {
    fakeApi();
    open();
    const { editor, text, save } = await edit();

    const noAlt = { ...files[0], explanation: [{ type: 'image', assetId: 'meridian-line' }] };
    fireEvent.change(text, { target: { value: stringify(noAlt) } });
    expect(save.disabled).toBe(true);
    expect(within(editor).getByRole('list', { name: 'Issues' }).textContent).toMatch(/alt/i);
  });

  it('keeps the edit and shows the refusal when the conflict is not a newer version', async () => {
    fakeApi(({ method, path }) =>
      method === 'POST' && path.endsWith('/versions')
        ? Response.json(
            {
              type: '/problems/content_conflict',
              title: 'Conflict',
              status: 409,
              code: 'content_conflict',
              detail: 'The question is retired.',
            },
            { status: 409 },
          )
        : undefined,
    );
    open();
    const { editor, text, save } = await edit();

    fireEvent.change(text, { target: { value: text.value.replace('Kensington', 'Chelsea') } });
    fireEvent.click(save);

    expect((await within(editor).findByRole('alert')).textContent).toBe('The question is retired.');
    expect(text.value).toContain('Chelsea');
  });

  it('ADM-01: saves the file with the version it was edited from, and opens the new version', async () => {
    const api = fakeApi();
    open();
    const { text, save } = await edit();

    fireEvent.change(text, { target: { value: text.value.replace('Kensington', 'Chelsea') } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    await screen.findByRole('heading', { level: 1, name: new RegExp(`${meridian}.*version 3`) });
    const [write] = api.writes();
    expect(write).toMatchObject({
      method: 'POST',
      path: `/admin/content/question/${meridian}/versions`,
      body: { baseVersion: 2 },
    });
    expect(JSON.stringify(write?.body)).toContain('Chelsea');
    expect(await screen.findByText('Chelsea')).toBeDefined();
  });

  it('ADM-01: keeps the edit on a 409 for a newer version, and offers to open it', async () => {
    const api = fakeApi(({ method, path }) =>
      method === 'POST' && path.endsWith('/versions')
        ? Response.json(
            {
              type: '/problems/content_conflict',
              title: 'Conflict',
              status: 409,
              code: 'content_conflict',
              detail: 'Version 2 is no longer its newest.',
            },
            { status: 409 },
          )
        : undefined,
    );
    open();
    const { editor, text, save } = await edit();
    api.supersede(meridian);

    fireEvent.change(text, { target: { value: text.value.replace('Kensington', 'Chelsea') } });
    fireEvent.click(save);

    const refusal = await within(editor).findByRole('alert');
    expect(refusal.textContent).toContain('Version 2 is no longer its newest.');
    expect(text.value).toContain('Chelsea');
    fireEvent.click(within(refusal).getByRole('button', { name: 'Open version 3' }));
    await screen.findByRole('heading', { level: 1, name: new RegExp(`${meridian}.*version 3`) });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('A11Y-10: announces the number of issues, not the whole list', async () => {
    fakeApi();
    open();
    const { editor, text } = await edit();
    expect(
      within(editor).getByRole('list', { name: 'Issues' }).getAttribute('aria-live'),
    ).toBeNull();

    fireEvent.change(text, { target: { value: text.value.replace(/^factCheck:[\s\S]*$/m, '') } });
    const count = within(editor).getByText(/^\d+ issues?$/);
    expect(count.getAttribute('aria-live')).toBe('polite');
    expect(count.textContent).not.toBe('0 issues');
  });
});

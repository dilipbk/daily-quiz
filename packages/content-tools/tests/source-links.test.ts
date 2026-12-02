import { describe, expect, it } from 'vitest';
import type { Issue } from '../src/index.ts';
import { common, issuesOf, record, typedDraft } from './typed-draft.ts';

// EG-44 (review item 10): a source link carries no tracking parameter, wherever one stands.

const found = (draft: unknown): Issue[] =>
  issuesOf(draft).filter((issue) => issue.code === 'source.tracking_parameter');

const clean = typedDraft({ accepted: ['Canberra'] });
const tracked = 'https://www.example.org/facts?utm_source=news&page=2#top';

describe('source.tracking_parameter', () => {
  it('a player source with utm_source is an error at its url; the message names it and shows the link without it', () => {
    const draft = { ...clean, sources: [{ title: 'A', url: tracked }] };
    const [issue, ...rest] = found(draft);
    expect(rest).toEqual([]);
    expect(issue).toMatchObject({
      severity: 'error',
      path: ['sources', 0, 'url'],
      rules: ['SAFE-07', 'PLAY-06', 'EG-44'],
    });
    expect(issue?.message).toContain('"utm_source"');
    expect(issue?.message).toContain('"https://www.example.org/facts?page=2#top"');
  });

  it('a fact-check record source is checked the same way', () => {
    const base = record(['key', 'explanation']);
    const draft = {
      ...clean,
      factCheck: {
        ...base,
        sources: [{ ...base.sources[0], url: 'https://www.example.org/facts?gclid=abc' }],
      },
    };
    const [issue] = found(draft);
    expect(issue?.path).toEqual(['factCheck', 'sources', 0, 'url']);
    expect(issue?.message).toContain('"gclid"');
    expect(issue?.message).toContain('"https://www.example.org/facts"');
  });

  it('a link inside a block of the prompt or the explanation is checked too', () => {
    const link = (href: string) => [
      {
        type: 'paragraph',
        children: [{ type: 'link', href, children: [{ type: 'text', text: 'See this' }] }],
      },
    ];
    const draft = {
      ...clean,
      prompt: link('https://www.example.org/a?FBCLID=1'),
      explanation: link('https://www.example.org/b?x=1&UTM_Medium=m'),
    };
    expect(found(draft).map((issue) => issue.path)).toEqual([
      ['prompt', 0, 'children', 0, 'href'],
      ['explanation', 0, 'children', 0, 'href'],
    ]);
  });

  it('names a tracking parameter once, however often the link repeats it', () => {
    const draft = {
      ...clean,
      sources: [{ title: 'A', url: 'https://www.example.org/p?utm_source=a&utm_source=b&x=1' }],
    };
    const [issue] = found(draft);
    expect(issue?.message).toBe(
      'Remove the tracking parameter "utm_source" from this link, which tracks the visit and adds nothing to the page: link to "https://www.example.org/p?x=1".',
    );
  });

  it('names every tracking parameter of a link, and keeps the others', () => {
    const draft = {
      ...clean,
      sources: [{ title: 'A', url: 'https://www.example.org/p?a=1&gclid=2&utm_campaign=3' }],
    };
    const [issue] = found(draft);
    expect(issue?.message).toContain('"gclid"');
    expect(issue?.message).toContain('"utm_campaign"');
    expect(issue?.message).toContain('"https://www.example.org/p?a=1"');
  });

  it.each([
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'utm_id',
    'fbclid',
    'gclid',
  ])('refuses %s, in any case (item 2)', (name) => {
    for (const written of [name, name.toUpperCase()]) {
      const url = `https://www.example.org/facts?${written}=1&page=2`;
      const [issue, ...rest] = found({ ...clean, sources: [{ title: 'A', url }] });
      expect(rest).toEqual([]);
      expect(issue?.message).toContain(`"${written}"`);
      expect(issue?.message).toContain('"https://www.example.org/facts?page=2"');
    }
  });

  it('clean twins: ordinary parameters, a name only like a listed one, and utm_zone (item 2)', () => {
    const urls = [
      'https://www.example.org/facts?page=2',
      'https://www.example.org/facts?utm_zone=33',
      'https://www.example.org/facts?utm_=1&utm_sources=2',
      'https://www.example.org/facts?autm_source=1&myfbclid=2',
      'https://www.example.org/facts#utm_source=1',
      common.sources[0]?.url ?? '',
    ];
    for (const url of urls) {
      expect(found({ ...clean, sources: [{ title: 'A', url }] })).toEqual([]);
    }
  });
});

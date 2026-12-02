import { parseLocalDate } from '@repo/game-rules';
import { describe, expect, it } from 'vitest';
import { idContainsAnswer, validateQuestion } from '../../src/index.ts';
import type { QuestionFile } from '../../src/index.ts';

const today = parseLocalDate('2026-11-30');
const sourceUrl = 'https://www.example.org/facts';

const record = (checked: string[]) => ({
  result: 'pass',
  checker: { ai: { model: 'example-model-1', run: 'check-0001' } },
  checkedOn: '2026-11-23',
  sources: [
    {
      url: sourceUrl,
      publisher: 'Example Publisher',
      tier: 'A',
      openedOn: '2026-11-23',
      quote: 'A sentence from the page that supports the key.',
    },
  ],
  checked: checked.map((part) => ({ part, source: 1 })),
});

const common = {
  locale: 'en',
  domain: 'science',
  topic: 'space',
  difficulty: 'easy',
  drafter: { person: 'example-drafter' },
  sources: [{ title: 'Example Publisher: the facts', url: sourceUrl }],
  explanation: 'Because the facts say so.',
  prompt: 'Which one is it?',
};

const typeAnswer = (id: string, accepted: string[]) => ({
  ...common,
  id,
  question: { type: 'type_answer', payload: { format: 'text' }, key: { accepted } },
  factCheck: record(['key', 'explanation']),
});

const choice = (id: string, contents: string[]) => ({
  ...common,
  id,
  question: {
    type: 'single_choice',
    payload: {
      options: contents.map((content, index) => ({ id: String.fromCharCode(97 + index), content })),
    },
    key: { correctOptionId: 'a' },
  },
  factCheck: record([
    'key',
    ...contents.slice(1).map((_, index) => `option:${String.fromCharCode(98 + index)}`),
    'explanation',
  ]),
});

const fileOf = (draft: unknown): QuestionFile => {
  const { file } = validateQuestion(draft, { today });
  if (file === undefined) throw new Error('the draft should parse');
  return file;
};

const found = (draft: unknown) => idContainsAnswer(fileOf(draft));

describe('idContainsAnswer: refused (TX-10, addition C)', () => {
  it.each<[string, string, string[]]>([
    ['planet-mars-0001 with accepted "Mars"', 'planet-mars-0001', ['Mars']],
    ['ww2-end-1945 with accepted "1945"', 'ww2-end-1945', ['1945']],
    ['marvel-spider-man with accepted "Spider-Man"', 'marvel-spider-man', ['Spider-Man']],
    ['an alias "UK" in flags-uk-0001', 'flags-uk-0001', ['United Kingdom', 'UK']],
    [
      'verne-20000-leagues-under-the-sea with accepted "20,000 Leagues Under the Sea"',
      'verne-20000-leagues-under-the-sea',
      ['20,000 Leagues Under the Sea'],
    ],
    [
      'verne-20-000-leagues-under-the-sea with accepted "20,000 Leagues Under the Sea"',
      'verne-20-000-leagues-under-the-sea',
      ['20,000 Leagues Under the Sea'],
    ],
  ])('%s', (_name, id, accepted) => {
    const issues = found(typeAnswer(id, accepted));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      code: 'id.contains_answer',
      severity: 'error',
      path: ['id'],
      rules: ['TX-10'],
    });
    expect(issues[0]?.message).toContain('names the subject, never the answer');
  });

  it('a single_choice whose correct option "Oslo" is in capital-oslo', () => {
    const issues = found(choice('capital-oslo', ['Oslo', 'Bergen', 'Trondheim']));
    expect(issues.map((issue) => issue.code)).toEqual(['id.contains_answer']);
    expect(issues[0]?.message).toContain('"Oslo"');
  });

  it('a wrong option in the id is fine', () => {
    expect(found(choice('capital-bergen', ['Oslo', 'Bergen', 'Trondheim']))).toEqual([]);
  });
});

describe('idContainsAnswer: passes', () => {
  it.each<[string, string, string[]]>([
    [
      'example-capital-canberra with accepted "Australia"',
      'example-capital-canberra',
      ['Australia'],
    ],
    ['grammar-a-noun with accepted "A"', 'grammar-a-noun', ['A']],
    [
      'marsupials-0001 with accepted "Mars", because a whole word is needed',
      'marsupials-0001',
      ['Mars'],
    ],
    [
      'verne-submarine-novel with accepted "20,000 Leagues Under the Sea"',
      'verne-submarine-novel',
      ['20,000 Leagues Under the Sea'],
    ],
    [
      'verne-20000-leagues with accepted "20,000 Leagues Under the Sea", which is only part of it',
      'verne-20000-leagues',
      ['20,000 Leagues Under the Sea'],
    ],
  ])('%s', (_name, id, accepted) => {
    expect(found(typeAnswer(id, accepted))).toEqual([]);
  });
});

describe('validateQuestion runs the rule', () => {
  it('reports id.contains_answer for planet-mars-0001', () => {
    const { issues } = validateQuestion(typeAnswer('planet-mars-0001', ['Mars']), { today });
    expect(issues.filter((issue) => issue.code === 'id.contains_answer')).toHaveLength(1);
  });

  it('reports nothing for marsupials-0001', () => {
    const { issues } = validateQuestion(typeAnswer('marsupials-0001', ['Mars']), { today });
    expect(issues.filter((issue) => issue.code === 'id.contains_answer')).toEqual([]);
  });
});

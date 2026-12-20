import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Block, ImageBlock, Inline } from '@repo/content-blocks';
import { themes } from '@repo/design-tokens';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { openBrowserAsync, WebBrowserResultType } from 'expo-web-browser';
import { Platform, StyleSheet } from 'react-native';
import { FadeIn, FadeInDown, useReducedMotion, ZoomIn } from 'react-native-reanimated';

import {
  AnswerButton,
  Blocks,
  ExplanationPanel,
  QuestionView,
  Text,
  wordsOf,
  type AnswerState,
} from '.';
import '../../lib/i18n';
import { reportError } from '../../lib/reporter';
import { setFontScale } from '../../set-font-scale';

jest.mock('expo-web-browser', () => ({
  ...jest.requireActual<object>('expo-web-browser'),
  openBrowserAsync: jest.fn(),
}));
jest.mock('../../lib/reporter', () => ({ reportError: jest.fn() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));

const none = { media: [], math: [], code: [] };
const text = (value: string) => ({ type: 'text' as const, text: value });

beforeEach(() => {
  jest.clearAllMocks();
  setFontScale(1);
});

describe('AnswerButton (A11Y-01, A11Y-05, A11Y-07)', () => {
  const answer = (state: AnswerState, onPress = jest.fn()) =>
    render(
      <AnswerButton label="Jupiter" state={state} onPress={onPress}>
        <Text>Jupiter</Text>
      </AnswerButton>,
    );

  it.each([
    ['idle', 'Jupiter', undefined, { disabled: false }],
    ['locked', 'Jupiter', undefined, { disabled: true, selected: true }],
    ['correct', 'Correct, your answer. Jupiter.', 'Correct', { disabled: true, selected: true }],
    [
      'incorrect',
      'Incorrect, your answer. Jupiter.',
      'Incorrect',
      { disabled: true, selected: true },
    ],
    ['revealed', 'Correct answer. Jupiter.', 'Correct answer', { disabled: true }],
    ['disabled', 'Jupiter', undefined, { disabled: true }],
  ] as const)('%s says "%s" and shows %s', async (state, name, caption, expected) => {
    await answer(state);
    expect(screen.getByRole('button', { name }).props.accessibilityState).toMatchObject(expected);
    const shown = ['Correct', 'Incorrect', 'Correct answer'].filter((w) => screen.queryByText(w));
    expect(shown).toEqual(caption ? [caption] : []);
  });

  it('takes a tap only while it is idle', async () => {
    const onPress = jest.fn();
    await answer('idle', onPress);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
    await answer('locked', onPress);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('size and motion', () => {
  it('an answer is at least 80 pt high on iPhone and 88 dp on Android (A11Y-07)', async () => {
    await render(
      <AnswerButton label="Jupiter" state="idle" onPress={jest.fn()}>
        <Text>Jupiter</Text>
      </AnswerButton>,
    );
    const minHeight = Platform.OS === 'android' ? 88 : 80;
    expect(screen.getByRole('button').children[0]).toHaveStyle({ minHeight });
  });

  it.each([
    [false, true],
    [true, false],
  ])('with Reduce Motion %s, the mark of a result grows: %s (A11Y-04)', async (reduced, grows) => {
    jest.mocked(useReducedMotion).mockReturnValue(reduced);
    await render(
      <AnswerButton label="Jupiter" state="correct" onPress={jest.fn()}>
        <Text>Jupiter</Text>
      </AnswerButton>,
    );
    const entering = screen.container
      .queryAll(({ props }) => props.entering !== undefined)
      .map(({ props }) => props.entering as unknown);
    expect(entering).toHaveLength(2);
    expect(entering.includes(ZoomIn)).toBe(grows);
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  it('the explanation rises into place, and only fades under Reduce Motion (A11Y-04)', async () => {
    const panel = (
      <ExplanationPanel
        result="correct"
        answer="Jupiter"
        blocks={[]}
        renderings={none}
        sources={[]}
      />
    );
    // Compared as booleans: a failed toBe would try to print the stand-in, which has no end.
    const entersWith = (builder: unknown) => screen.root?.props.entering === builder;
    await render(panel);
    expect(entersWith(FadeInDown)).toBe(true);
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await render(panel);
    expect(entersWith(FadeIn)).toBe(true);
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });
});

describe('ExplanationPanel (PLAY-06, SEC-08)', () => {
  const source = { title: 'Pacific Ocean', url: 'https://en.wikipedia.org/wiki/Pacific_Ocean' };
  const panel = (sources: (typeof source)[]) =>
    render(
      <ExplanationPanel
        result="incorrect"
        answer="Jupiter"
        blocks={[{ type: 'paragraph', children: [text('It turns fastest.')] }]}
        renderings={none}
        sources={sources}
      />,
    );

  it('names the result once, in its heading', async () => {
    await panel([source]);
    expect(screen.getByRole('header', { name: 'Incorrect. The answer is Jupiter.' })).toBeTruthy();
  });

  it('opens a source in the in-app browser, and reports a browser that fails', async () => {
    jest.mocked(openBrowserAsync).mockRejectedValue(new Error('No browser'));
    await panel([source]);
    await fireEvent.press(screen.getByRole('link', { name: 'Source: Pacific Ocean' }));
    expect(openBrowserAsync).toHaveBeenCalledWith(source.url);
    await waitFor(() => {
      expect(reportError).toHaveBeenCalledTimes(1);
    });
  });

  it('says time ran out without blame, and the answer (DS-04 ruling 8)', async () => {
    await render(
      <ExplanationPanel
        result="timeUp"
        answer="Jupiter"
        blocks={[]}
        renderings={none}
        sources={[]}
      />,
    );
    expect(screen.getByRole('header', { name: 'Time’s up. The answer is Jupiter.' })).toBeTruthy();
  });

  it('lists several sources under a heading', async () => {
    await panel([source, { title: 'Oceans', url: 'https://example.org/oceans' }]);
    expect(screen.getByText('Sources')).toBeTruthy();
    expect(
      screen.getAllByRole('link').map((link) => link.props.accessibilityLabel as string),
    ).toEqual(['Pacific Ocean', 'Oceans']);
  });
});

describe('ExplanationPanel: Read more (DS-03 14.1)', () => {
  const why = 'Jupiter spins once in under ten hours, faster than any other planet we know of.';
  const panel = (blocks: Block[], picture?: ImageBlock) =>
    render(
      <ExplanationPanel
        result="correct"
        answer="Picture 2"
        blocks={blocks}
        renderings={none}
        sources={[]}
        picture={picture}
      />,
    );
  const paragraph = (words: string): Block => ({ type: 'paragraph', children: [text(words)] });
  const layOut = (lineCount: number) =>
    fireEvent(screen.getByText(why), 'textLayout', {
      nativeEvent: { lines: Array.from({ length: lineCount }, () => ({ text: 'line' })) },
    });

  it('has no Read more when the text fits in two lines and holds no other block', async () => {
    await panel([paragraph(why)]);
    await layOut(2);
    expect(screen.queryByRole('button', { name: 'Read more' })).toBeNull();
  });

  it('clamps a longer text to two lines, which the screen reader still reads whole', async () => {
    await panel([paragraph(why)]);
    await layOut(3);
    const clamped = () => screen.container.queryAll(({ props }) => props.numberOfLines === 2);
    expect(clamped()).toHaveLength(1);
    expect(screen.getByLabelText(why)).toBeTruthy();
    const more = screen.getByRole('button', { name: 'Read more' });
    expect(more.props.accessibilityState).toMatchObject({ expanded: false });
    await fireEvent.press(more);
    expect(clamped()).toHaveLength(0);
    expect(
      screen.getByRole('button', { name: 'Show less' }).props.accessibilityState,
    ).toMatchObject({
      expanded: true,
    });
  });

  it('ends before a block it would cut, and shows it on Read more', async () => {
    await panel([paragraph(why), { type: 'quote', children: [text('Eppur si muove')] }]);
    expect(screen.queryByLabelText('Quote. Eppur si muove')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Read more' }));
    expect(screen.getByLabelText('Quote. Eppur si muove')).toBeTruthy();
  });

  it('opens whole at the accessibility text sizes, with no Read more', async () => {
    setFontScale(2);
    await panel([paragraph(why), { type: 'quote', children: [text('Eppur si muove')] }]);
    expect(screen.getByLabelText('Quote. Eppur si muove')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Read more' })).toBeNull();
  });

  it('reads the whole text while collapsed, then Read more, screen reader or not', async () => {
    await panel([paragraph(why), { type: 'quote', children: [text('Eppur si muove')] }]);
    expect(screen.getByLabelText(`${why} Eppur si muove`)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Read more' })).toBeTruthy();
  });

  it('swaps the text at once under Reduce Motion', async () => {
    const opened = async () => {
      await panel([paragraph(why), { type: 'quote', children: [text('Eppur si muove')] }]);
      await fireEvent.press(screen.getByRole('button', { name: 'Read more' }));
      // The panel enters too; the added text is the second that does.
      return screen.container.queryAll(({ props }) => props.entering !== undefined).length;
    };
    expect(await opened()).toBe(2);
    jest.mocked(useReducedMotion).mockReturnValue(true);
    expect(await opened()).toBe(1);
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  it('leaves out the right picture once it fails, and never says "Still loading" on it', async () => {
    jest.useFakeTimers();
    const dolphin = {
      assetId: 'dolphin',
      kind: 'image' as const,
      width: 400,
      height: 300,
      placeholder: null,
      sources: [{ url: 'https://media.example.org/d.avif', format: 'avif', width: 400, bytes: 1 }],
    };
    await render(
      <ExplanationPanel
        result="correct"
        answer="Picture 2"
        blocks={[]}
        renderings={{ ...none, media: [dolphin] }}
        sources={[]}
        picture={{ type: 'image', assetId: 'dolphin', alt: 'A dolphin leaping' }}
      />,
    );
    await act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.queryByText('Still loading')).toBeNull();
    await fireEvent(screen.getByTestId('picture-dolphin'), 'error', { nativeEvent: {} });
    expect(screen.queryByTestId('picture-dolphin')).toBeNull();
    expect(screen.queryByText('A dolphin leaping')).toBeNull();
    jest.useRealTimers();
  });

  it('shows the right picture beside the answer, and its heading names it', async () => {
    await panel([], { type: 'image', assetId: 'dolphin', alt: 'A dolphin leaping' });
    expect(
      screen.getByRole('header', { name: 'Correct. Picture 2. A dolphin leaping' }),
    ).toBeTruthy();
  });
});

describe('QuestionView (A11Y-02, DS-03 8.5)', () => {
  const view = (prompt: Block[]) =>
    render(<QuestionView at={1} total={8} domain="geography" prompt={prompt} renderings={none} />);
  const inHeading = () => {
    const heading = within(screen.getByRole('header'));
    return [...heading.queryAllByRole('link'), ...heading.queryAllByRole('image')];
  };

  it('reads the counter, the domain and the first paragraph as one heading', async () => {
    await view([{ type: 'paragraph', children: [text('Which river is longest?')] }]);
    expect(
      screen.getByRole('header', {
        name: 'Question 1 of 8. Geography. Which river is longest?',
      }),
    ).toBeTruthy();
  });

  it.each<[string, Block, string]>([
    [
      'a paragraph with a link',
      {
        type: 'paragraph',
        children: [
          text('Which river is on '),
          { type: 'link', href: 'https://example.org', children: [text('this map')] },
        ],
      },
      'Which river is on this map',
    ],
    ['a picture', { type: 'image', assetId: 'nile', alt: 'A river' }, 'A river'],
  ])(
    'draws %s after the heading, its own stop, the heading still saying it',
    async (_, first, words) => {
      await view([first]);
      // The landing reads the heading, so it says the question even when it can't hold it.
      expect(
        screen.getByRole('header', { name: `Question 1 of 8. Geography. ${words}` }),
      ).toBeTruthy();
      expect(inHeading()).toHaveLength(0);
      expect(
        screen.queryByRole('link', { name: 'this map' }) ??
          screen.getByRole('button', { name: 'Reload picture' }),
      ).toBeTruthy();
    },
  );
});

describe('Blocks (§11.3)', () => {
  const code = { type: 'code' as const, language: 'python', source: 'if x:\n  go()' };
  const lines = [
    [
      { text: 'if', kind: 'keyword' },
      { text: ' x:', kind: 'a_new_kind' },
    ],
    [{ text: '  go()', kind: 'function' }],
  ];
  const keyword = () =>
    StyleSheet.flatten(screen.getByText('if').props.style as object) as { fontWeight?: number };

  it('draws a listing line by line, with keywords bold and an unknown kind plain', async () => {
    await render(<Blocks blocks={[code]} renderings={{ ...none, code: [{ ...code, lines }] }} />);
    expect(screen.getByLabelText('Code, Python')).toBeTruthy();
    expect(screen.getByText('if x:')).toBeTruthy();
    expect(screen.getByText('  go()')).toBeTruthy();
    expect(keyword().fontWeight).toBe(700);
  });

  it('draws the source when the listing was never rendered', async () => {
    await render(<Blocks blocks={[code]} renderings={none} />);
    expect(screen.getByText('if x:')).toBeTruthy();
    expect(screen.getByText('  go()')).toBeTruthy();
  });

  const paragraph = (...children: Inline[]): Block => ({ type: 'paragraph', children });
  const link = (href: string, words: string): Inline => ({
    type: 'link',
    href,
    children: [text(words)],
  });

  it('puts a link on its own line, its own stop, opening in the in-app browser (SEC-08)', async () => {
    await render(
      <Blocks
        blocks={[
          paragraph(text('See '), link('https://example.org/a', 'the map'), text(' first.')),
        ]}
        renderings={none}
      />,
    );
    jest.mocked(openBrowserAsync).mockResolvedValue({ type: WebBrowserResultType.DISMISS });
    const stop = screen.getByRole('link', { name: 'the map' });
    expect(stop.props.accessibilityHint).toBe('Opens in the in-app browser');
    // 22 pt of text and 12 above and below: a 48 pt target (DS-03 8.5).
    const slop = themes.light.space.md;
    expect(stop.props.hitSlop).toEqual({ top: slop, bottom: slop, left: slop, right: slop });
    expect(screen.getByText('See')).toBeTruthy();
    expect(screen.getByText('first.')).toBeTruthy();
    await fireEvent.press(stop);
    expect(openBrowserAsync).toHaveBeenCalledWith('https://example.org/a');
  });

  it('keeps the punctuation after a link on its line', async () => {
    await render(
      <Blocks
        blocks={[paragraph(text('From '), link('https://example.org/a', 'the map'), text('.'))]}
        renderings={none}
      />,
    );
    const lines = screen.getByRole('link', { name: 'the map' }).parent?.parent;
    expect(lines?.props.children).toHaveLength(2);
  });

  it('draws a link that is not https as its words, which open nothing', async () => {
    await render(
      <Blocks blocks={[paragraph(link('http://example.org', 'old page'))]} renderings={none} />,
    );
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('old page')).toBeTruthy();
  });

  it('draws inline marks: bold, italic and code in place, scripts raised or lowered', async () => {
    await render(
      <Blocks
        blocks={[
          paragraph(
            { type: 'text', text: 'Bold', marks: ['bold'] },
            { type: 'text', text: 'Slant', marks: ['italic'] },
            { type: 'text', text: 'len()', marks: ['code'] },
            text('H'),
            { type: 'text', text: '2', marks: ['subscript'] },
            text('O, 10'),
            { type: 'text', text: '8', marks: ['superscript'] },
            { type: 'text', text: 'abc', marks: ['superscript'] },
          ),
        ]}
        renderings={none}
      />,
    );
    const flat = (words: string) =>
      StyleSheet.flatten(screen.getByText(words).props.style as object) as Record<string, unknown>;
    expect(flat('Bold').fontFamily).toMatch(/Bold$/);
    expect(flat('Slant').fontStyle).toBe('italic');
    expect(flat('len()').fontFamily).toBe(themes.light.type.code.fontFamily);
    expect(screen.getByText('₂')).toBeTruthy();
    expect(screen.getByText('⁸')).toBeTruthy();
    // No raised form for every letter, so the span keeps its letters, smaller.
    expect(flat('abc').fontSize).toBeLessThan(flat('Bold').fontSize as number);
  });

  it('reads a quote as a quote', async () => {
    await render(
      <Blocks blocks={[{ type: 'quote', children: [text('To be')] }]} renderings={none} />,
    );
    expect(screen.getByLabelText('Quote. To be').props.accessible).toBe(true);
  });

  it('keeps a link in a quote or a list item its own stop (SEC-08)', async () => {
    const withLink = [text('See '), link('https://example.org/a', 'the map')];
    await render(
      <Blocks
        blocks={[
          { type: 'quote', children: withLink },
          { type: 'list', ordered: false, items: [{ children: withLink }] },
        ]}
        renderings={none}
      />,
    );
    const merged = screen.container.queryAll(
      ({ props }) => props.accessible === true && props.accessibilityLabel === 'See the map',
    );
    expect(merged).toHaveLength(0);
    expect(screen.queryByLabelText('Quote. See the map')).toBeNull();
    expect(screen.getAllByRole('link', { name: 'the map' })).toHaveLength(2);
  });

  it.each([
    [true, ['List, 2 items. 1. One', '2. Two']],
    [false, ['List, 2 items. One', 'Two']],
  ])(
    'reads a list (ordered: %s) with its count, and each item with its number',
    async (ordered, labels) => {
      await render(
        <Blocks
          blocks={[
            {
              type: 'list',
              ordered,
              items: [{ children: [text('One')] }, { children: [text('Two')] }],
            },
          ]}
          renderings={none}
        />,
      );
      // React Native's list role says no count on iOS, so the first item says it (DS-03 8.5).
      expect(screen.container.queryAll(({ props }) => props.role === 'list')).toHaveLength(1);
      expect(
        screen.getAllByRole('listitem').map((item) => item.props.accessibilityLabel as string),
      ).toEqual(labels);
    },
  );

  it('says the count and number of an item holding a link on its marker', async () => {
    await render(
      <Blocks
        blocks={[
          {
            type: 'list',
            ordered: true,
            items: [{ children: [link('https://example.org', 'A map')] }],
          },
        ]}
        renderings={none}
      />,
    );
    expect(screen.getByLabelText('List, 1 item. 1.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'A map' })).toBeTruthy();
  });

  it('hides a bullet beside a link when it has nothing to say', async () => {
    const item = { children: [link('https://example.org', 'A map')] };
    await render(
      <Blocks blocks={[{ type: 'list', ordered: false, items: [item, item] }]} renderings={none} />,
    );
    const bullets = screen.getAllByText('•');
    expect(bullets).toHaveLength(1);
    expect(bullets[0]?.props.accessibilityLabel).toBe('List, 2 items.');
    expect(screen.getAllByText('•', { includeHiddenElements: true })).toHaveLength(2);
  });

  it.each<[Block, string]>([
    [paragraph(text('See '), link('https://example.org', 'this')), 'See this'],
    [
      {
        type: 'list',
        ordered: false,
        items: [{ children: [text('One')] }, { children: [text('Two')] }],
      },
      'One\nTwo',
    ],
    [{ type: 'math', latex: 'x^2' }, 'x^2'],
    [{ type: 'image', assetId: 'map', alt: 'A map of a river' }, 'A map of a river'],
    [{ type: 'audio', assetId: 'song', transcript: 'A bird sings' }, 'A bird sings'],
  ])('puts a block in words for a label: %j', (block, words) => {
    expect(wordsOf([block], none)).toBe(words);
  });

  it('scrolls a long listing sideways with an indicator at the default size', async () => {
    await render(<Blocks blocks={[code]} renderings={none} />);
    expect(screen.getByTestId('scroll-row')).toBeTruthy();
  });

  it('wraps a listing at the largest text, marking each continuation and reading each line once', async () => {
    setFontScale(2);
    await render(<Blocks blocks={[code]} renderings={{ ...none, code: [{ ...code, lines }] }} />);
    expect(screen.queryByTestId('scroll-row')).toBeNull();
    const first = screen.getByLabelText('if x:');
    // The platform wrapped the first line after its keyword.
    await fireEvent(screen.getByTestId('code-line-0'), 'textLayout', {
      nativeEvent: { lines: [{ text: 'if' }, { text: '\u200b x:' }] },
    });
    expect(screen.getByText('↪')).toBeTruthy();
    expect(screen.getByText('if')).toBeTruthy();
    expect(screen.getByText('x:')).toBeTruthy();
    expect(first.props.accessibilityLabel).toBe('if x:');
    expect(screen.getByLabelText('  go()')).toBeTruthy();
  });

  describe('pictures', () => {
    const block = {
      type: 'image' as const,
      assetId: 'nile',
      alt: 'A long river crossing a desert',
    };
    const asset = {
      assetId: 'nile',
      kind: 'image' as const,
      width: 1200,
      height: 520,
      placeholder: null,
      sources: [
        { url: 'https://media.example.org/nile.avif', format: 'avif', width: 960, bytes: 1 },
      ],
    };
    const picture = (media = [asset]) =>
      render(<Blocks blocks={[block]} renderings={{ ...none, media }} />);

    beforeEach(() => {
      jest.useFakeTimers();
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    it('says it is loading, then shows "Still loading" after 2 s, keeping its box', async () => {
      await picture();
      expect(screen.getByLabelText('A long river crossing a desert Loading.')).toBeTruthy();
      expect(screen.queryByText('Still loading')).toBeNull();
      await act(() => {
        jest.advanceTimersByTime(2000);
      });
      expect(screen.getByText('Still loading')).toBeTruthy();
    });

    it('is read by its alt text once it arrives, and nothing is announced', async () => {
      await picture();
      await fireEvent(screen.getByTestId('picture-nile'), 'load', { nativeEvent: {} });
      await act(() => {
        jest.advanceTimersByTime(6000);
      });
      expect(
        screen.getByRole('imagebutton', { name: 'A long river crossing a desert' }),
      ).toBeTruthy();
      expect(screen.queryByText('Still loading')).toBeNull();
    });

    it.each([
      [
        'fails',
        async () => fireEvent(screen.getByTestId('picture-nile'), 'error', { nativeEvent: {} }),
      ],
      [
        'is still loading at 5 s',
        async () =>
          act(() => {
            jest.advanceTimersByTime(5000);
          }),
      ],
    ])(
      'shows its alt text and Reload picture when it %s, and Reload tries again',
      async (_, fail) => {
        await picture();
        await fail();
        const failed = "We couldn't load the picture. It shows: A long river crossing a desert";
        expect(screen.getByLabelText(failed)).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Reload picture' }));
        expect(screen.getByLabelText('A long river crossing a desert Loading.')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Reload picture' })).toBeNull();
      },
    );

    it('opens in the zoom view once it has arrived, and closes again', async () => {
      await picture();
      expect(screen.queryByRole('imagebutton')).toBeNull();
      await fireEvent(screen.getByTestId('picture-nile'), 'load', { nativeEvent: {} });
      const opener = screen.getByRole('imagebutton', { name: 'A long river crossing a desert' });
      expect(opener.props.accessibilityHint).toBe('Opens it larger, to zoom');
      await fireEvent.press(opener);
      expect(screen.getByTestId('zoom-view')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      expect(screen.queryByTestId('zoom-view')).toBeNull();
    });

    it('shows the picture by its alt text in the zoom view, and a tap there opens nothing again', async () => {
      await picture();
      await fireEvent(screen.getByTestId('picture-nile'), 'load', { nativeEvent: {} });
      await fireEvent.press(screen.getByRole('imagebutton'));
      const zoomed = within(screen.getByTestId('zoom-view')).getByRole('image', {
        name: 'A long river crossing a desert',
      });
      await fireEvent.press(zoomed);
      expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    });

    it('opens the zoom view with no fade under Reduce Motion', async () => {
      const opensWith = async () => {
        await picture();
        await fireEvent(screen.getByTestId('picture-nile'), 'load', { nativeEvent: {} });
        await fireEvent.press(screen.getByRole('imagebutton'));
        return screen.container.queryAll(({ props }) => props.animationType !== undefined)[0]?.props
          .animationType as unknown;
      };
      expect(await opensWith()).toBe('fade');
      jest.mocked(useReducedMotion).mockReturnValue(true);
      expect(await opensWith()).toBe('none');
      jest.mocked(useReducedMotion).mockReturnValue(false);
    });

    it('fades in as it arrives, under Reduce Motion too, as only its opacity changes', async () => {
      jest.mocked(useReducedMotion).mockReturnValue(true);
      await picture();
      expect(screen.getByTestId('picture-nile').props.transition).toEqual({
        duration: themes.light.motion.fast.ms,
      });
      jest.mocked(useReducedMotion).mockReturnValue(false);
    });

    it("runs to the card's edges at the largest text (DS-03 8.3)", async () => {
      const edges = () =>
        screen.container.queryAll(
          ({ props }) =>
            (StyleSheet.flatten(props.style as object) as { marginHorizontal?: number } | undefined)
              ?.marginHorizontal === -24,
        );
      await render(
        <Blocks blocks={[block]} renderings={{ ...none, media: [asset] }} outset={24} />,
      );
      expect(edges()).toHaveLength(0);
      setFontScale(2);
      await render(
        <Blocks blocks={[block]} renderings={{ ...none, media: [asset] }} outset={24} />,
      );
      expect(edges()).toHaveLength(1);
    });

    it('shows a picture missing from the renderings as failed', async () => {
      await picture([]);
      expect(screen.getByText('A long river crossing a desert')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Reload picture' })).toBeTruthy();
    });
  });

  describe('maths', () => {
    const latex = '2x + 6 = 20';
    const rendering = (widthEx: number, speech?: string) => ({
      ...none,
      math: [{ latex, svg: '<svg viewBox="0 0 10 10"></svg>', widthEx, heightEx: 2, speech }],
    });
    const formula = (widthEx: number, speech?: string) =>
      render(<Blocks blocks={[{ type: 'math', latex }]} renderings={rendering(widthEx, speech)} />);
    // What the platform does: lays out the row, then the scroll view the row may hold.
    const fit = async (width: number) => {
      const layout = { nativeEvent: { layout: { width, height: 40, x: 0, y: 0 } } };
      await fireEvent(screen.getByTestId('math-row'), 'layout', layout);
      const scroller = screen.queryByTestId('scroll-row');
      if (scroller) await fireEvent(scroller, 'layout', layout);
    };

    it('is a picture read by its spoken form, or by its LaTeX', async () => {
      await formula(12, '2 x plus 6 equals 20');
      expect(screen.getByRole('imagebutton', { name: '2 x plus 6 equals 20' })).toBeTruthy();
      await formula(12);
      expect(screen.getByRole('imagebutton', { name: latex })).toBeTruthy();
    });

    it('scrolls sideways, and says so, only when it is wider than its row', async () => {
      await formula(12, 'x');
      await fit(320);
      expect(screen.getByRole('imagebutton').props.accessibilityHint).toBe(
        'Opens it larger, to zoom',
      );
      expect(screen.queryByTestId('scroll-indicator')).toBeNull();
      await formula(200, 'x');
      await fit(320);
      expect(screen.getByRole('imagebutton').props.accessibilityHint).toBe(
        'Swipe to see the rest. Opens it larger, to zoom',
      );
      expect(screen.getByTestId('scroll-indicator')).toBeTruthy();
    });

    it('opens in the zoom view', async () => {
      await formula(12, 'x');
      await fireEvent.press(screen.getByRole('imagebutton', { name: 'x' }));
      expect(screen.getByTestId('zoom-view')).toBeTruthy();
    });

    it('grows with the text size (A11Y-03)', async () => {
      const width = async () => {
        await formula(12, 'x');
        return StyleSheet.flatten(screen.getByTestId('formula').props.style as object) as {
          width: number;
        };
      };
      const small = (await width()).width;
      setFontScale(2);
      expect((await width()).width).toBeCloseTo(small * 2);
    });
  });

  it('reads maths by its spoken form', () => {
    const math = { latex: 'x^2', svg: '<svg/>', widthEx: 1, heightEx: 1, speech: 'x squared' };
    expect(wordsOf([{ type: 'math', latex: 'x^2' }], { ...none, math: [math] })).toBe('x squared');
  });
});

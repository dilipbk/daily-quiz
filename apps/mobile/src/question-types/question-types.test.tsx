import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { SessionQuestion } from '@repo/contracts';
import { questionFixtures } from '@repo/contracts/fixtures';
import { specMvpTunables, type Answer } from '@repo/quiz-engine';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { pressKey } from '../../test-support/keys';
import { rendererOf } from '.';
import '../lib/i18n';
import { useKeyListener } from '../lib/keys';
import { setFontScale } from '../set-font-scale';

function KeyListener() {
  useKeyListener(true, false);
  return null;
}

const fixture = (type: string) => {
  const item = questionFixtures.find(({ question }) => question.type === type);
  if (!item) throw new Error(`No fixture of ${type}`);
  return item;
};

async function play(item: SessionQuestion, given?: Answer | null, revealed = false) {
  const renderer = rendererOf(item);
  const onSubmit = jest.fn<(answer: Answer) => void>();
  const view = await render(
    <GestureHandlerRootView>
      <KeyListener />
      <renderer.Answers
        item={item}
        given={given}
        revealed={revealed}
        tunables={specMvpTunables}
        onSubmit={onSubmit}
      />
    </GestureHandlerRootView>,
  );
  return { renderer, onSubmit, view };
}

beforeEach(() => {
  setFontScale(1);
});

describe('single_choice (QT-04)', () => {
  it('answers from a tap anywhere on an answer, a formula or a link in it included', async () => {
    const base = fixture('single_choice');
    if (base.question.type !== 'single_choice') throw new Error('Not a single_choice');
    const latex = 'x^2';
    const item: SessionQuestion = {
      ...base,
      renderings: {
        ...base.renderings,
        math: [{ latex, svg: '<svg viewBox="0 0 10 10"></svg>', widthEx: 4, heightEx: 2 }],
      },
      question: {
        ...base.question,
        payload: {
          options: [
            { id: 'a', content: [{ type: 'math', latex }] },
            {
              id: 'b',
              content: [
                {
                  type: 'paragraph',
                  children: [
                    {
                      type: 'link',
                      href: 'https://example.org',
                      children: [{ type: 'text', text: 'A link' }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    };
    const { onSubmit } = await play(item);
    expect(screen.queryByRole('imagebutton')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    await fireEvent.press(screen.getByTestId('formula'));
    await fireEvent.press(screen.getByText('A link'));
    expect(screen.queryByTestId('zoom-view')).toBeNull();
    expect(onSubmit.mock.calls).toEqual([
      [{ type: 'single_choice', response: { optionId: 'a' } }],
      [{ type: 'single_choice', response: { optionId: 'b' } }],
    ]);
  });
});

describe('a choice by hardware keyboard (§9.2, A11Y-11)', () => {
  it('selects with keys 1 to n, answers the selected one with Enter, and then shows the keys', async () => {
    const item = fixture('single_choice');
    const { onSubmit } = await play(item);
    expect(screen.queryByText(/to choose, Enter to answer/)).toBeNull();
    await pressKey('Enter');
    await pressKey('Digit9');
    expect(onSubmit).not.toHaveBeenCalled();
    await pressKey('Digit2');
    const tiles = screen.getAllByRole('button');
    expect(
      tiles.map(
        (tile) => (tile.props.accessibilityState as { selected?: boolean }).selected === true,
      ),
    ).toEqual(tiles.map((_, at) => at === 1));
    expect(
      screen.getByText(
        `Press 1 to ${String(tiles.length)} to choose, Enter to answer, Esc to leave.`,
      ),
    ).toBeTruthy();
    await pressKey('Enter');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('says "1 or 2" for true or false', async () => {
    const { onSubmit } = await play(fixture('true_false'));
    await pressKey('Digit2');
    expect(screen.getByText('Press 1 or 2 to choose, Enter to answer, Esc to leave.')).toBeTruthy();
    await pressKey('Enter');
    expect(onSubmit).toHaveBeenCalledWith({ type: 'true_false', response: { value: false } });
  });
});

describe('true_false (QT-05)', () => {
  const item = fixture('true_false');

  it('offers True and False, and a tap answers', async () => {
    const { onSubmit } = await play(item);
    await fireEvent.press(await screen.findByRole('button', { name: 'False' }));
    expect(onSubmit).toHaveBeenCalledWith({ type: 'true_false', response: { value: false } });
  });

  it('names the result on the tiles after the reveal, and the right answer in words', async () => {
    const { renderer } = await play(item, { type: 'true_false', response: { value: false } }, true);
    expect(
      await screen.findByRole('button', { name: 'Incorrect, your answer. False.' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Correct answer. True.' })).toBeTruthy();
    expect(renderer.answerText(item)).toBe('True');
  });
});

describe('image_choice (QT-05, A11Y-10)', () => {
  const item = fixture('image_choice');
  const tiles = () =>
    screen.getAllByRole('button').map((tile) => tile.props.accessibilityLabel as string);

  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('labels each picture by its place, says it is loading, then reads its alt text', async () => {
    await play(item);
    expect(tiles()).toEqual([
      'Picture 1, picture loading',
      'Picture 2, picture loading',
      'Picture 3, picture loading',
      'Picture 4, picture loading',
    ]);
    await fireEvent(screen.getByTestId('picture-animal-shark'), 'load', { nativeEvent: {} });
    expect(tiles()[0]).toBe('Picture 1. A grey shark swimming over a reef');
  });

  it('can be answered while a picture is still loading, and the tap answers', async () => {
    const { onSubmit } = await play(item);
    await fireEvent.press(screen.getByRole('button', { name: 'Picture 2, picture loading' }));
    expect(onSubmit).toHaveBeenCalledWith({ type: 'image_choice', response: { optionId: 'b' } });
  });

  it('shows the alt text of a picture that failed, and one Reload pictures for all', async () => {
    await play(item);
    await fireEvent(screen.getByTestId('picture-animal-shark'), 'error', { nativeEvent: {} });
    await fireEvent(screen.getByTestId('picture-animal-penguin'), 'error', { nativeEvent: {} });
    expect(tiles()[0]).toBe('Picture 1. Picture not loaded. A grey shark swimming over a reef');
    expect(screen.getAllByRole('button', { name: 'Reload pictures' })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Reload pictures' }));
    expect(tiles()[0]).toBe('Picture 1, picture loading');
    expect(screen.queryByRole('button', { name: 'Reload pictures' })).toBeNull();
  });

  it('reloads only the pictures that failed', async () => {
    await play(item);
    await fireEvent(screen.getByTestId('picture-animal-shark'), 'load', { nativeEvent: {} });
    await fireEvent(screen.getByTestId('picture-animal-penguin'), 'error', { nativeEvent: {} });
    await fireEvent.press(screen.getByRole('button', { name: 'Reload pictures' }));
    expect(tiles()[0]).toBe('Picture 1. A grey shark swimming over a reef');
    expect(tiles()[2]).toBe('Picture 3, picture loading');
  });

  it('counts a picture still loading at 5 s as failed', async () => {
    await play(item);
    await act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(tiles()[1]).toBe('Picture 2. Picture not loaded. A dolphin leaping out of the sea');
  });

  it('names the result after the reveal, and gives the explanation the right picture', async () => {
    const { renderer } = await play(
      item,
      { type: 'image_choice', response: { optionId: 'a' } },
      true,
    );
    await fireEvent(screen.getByTestId('picture-animal-dolphin'), 'load', { nativeEvent: {} });
    expect(
      screen.getByRole('button', {
        name: 'Correct answer. Picture 2. A dolphin leaping out of the sea.',
      }),
    ).toBeTruthy();
    expect(renderer.answerText(item)).toBe('Picture 2');
    expect(renderer.answerPicture?.(item)?.assetId).toBe('animal-dolphin');
  });

  it('lays the pictures two to a row, and one to a row at the largest text', async () => {
    const rows = () => screen.getAllByTestId('picture-row').length;
    await play(item);
    expect(rows()).toBe(2);
    setFontScale(2);
    await play(item);
    expect(rows()).toBe(4);
  });
});

describe('type_answer (QT-03, QT-05)', () => {
  const base = fixture('type_answer');
  if (base.question.type !== 'type_answer') throw new Error('Not a type_answer');
  const painter: SessionQuestion = {
    ...base,
    question: {
      ...base.question,
      payload: { format: 'text' },
      key: { accepted: ['Vincent van Gogh', 'van Gogh'], maxTypos: 1 },
    },
  };
  const typed = (text: string): Answer => ({ type: 'type_answer', response: { text } });
  const field = () => screen.getByLabelText('Your answer');
  const check = () => screen.getByRole('button', { name: 'Check answer' });

  it('sends the text as typed from Check answer, and not while it holds only spaces', async () => {
    const { onSubmit } = await play(painter);
    expect(check()).toBeDisabled();
    await fireEvent.changeText(field(), '   ');
    expect(check()).toBeDisabled();
    await fireEvent.changeText(field(), ' van Gogh ');
    await fireEvent.press(check());
    expect(onSubmit.mock.calls).toEqual([[typed(' van Gogh ')]]);
  });

  it('checks the answer from the keyboard key too, and never a blank one', async () => {
    const { onSubmit } = await play(painter);
    await fireEvent(field(), 'submitEditing');
    expect(onSubmit).not.toHaveBeenCalled();
    await fireEvent.changeText(field(), 'Monet');
    await fireEvent(field(), 'submitEditing');
    expect(onSubmit.mock.calls).toEqual([[typed('Monet')]]);
  });

  it("stops at the engine's cap, and shows the keyboard the format asks for, with no help", async () => {
    await play(base);
    expect(field().props.maxLength).toBe(256);
    expect(field().props.keyboardType).toBe('numbers-and-punctuation');
    expect(field().props.autoCorrect).toBe(false);
    expect(field().props.autoCapitalize).toBe('none');
    await screen.unmount();
    await play(painter);
    expect(field().props.keyboardType).toBe('default');
  });

  it('counts the last 20 characters, and says so at 20 and at 0 only', async () => {
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await play(painter);
    await fireEvent.changeText(field(), 'a'.repeat(235));
    expect(screen.queryByText(/characters? left/)).toBeNull();
    await fireEvent.changeText(field(), 'a'.repeat(236));
    expect(screen.getByText('20 characters left')).toBeTruthy();
    await fireEvent.changeText(field(), 'a'.repeat(240));
    await fireEvent.changeText(field(), 'a'.repeat(256));
    const atCap = '0 characters left. An answer can be up to 256 characters.';
    expect(screen.getByText(atCap)).toBeTruthy();
    expect(said.mock.calls).toEqual([['20 characters left'], [atCap]]);
    said.mockRestore();
  });

  it('keeps the text in a field that no longer takes typing while it is checked, and says nothing', async () => {
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const { onSubmit } = await play(painter, typed('a'.repeat(235)));
    await fireEvent.changeText(field(), 'a'.repeat(236));
    await fireEvent(field(), 'submitEditing');
    expect(field().props.value).toBe('a'.repeat(235));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(check()).toBeDisabled();
    expect(said).not.toHaveBeenCalled();
    said.mockRestore();
  });

  it('shows what was typed as the result, as text and not a control, and the full answer for an alias', async () => {
    await play(painter, typed('van Gogh'), true);
    expect(screen.queryByLabelText('Your answer')).toBeNull();
    // Still there, out of sight and read-only, so the keyboard stays up (DS-04 decision 32).
    expect(screen.getByLabelText('Your answer', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /van Gogh/ })).toBeNull();
    expect(screen.getByLabelText('Correct, your answer. van Gogh.')).toBeTruthy();
    expect(screen.getByText('The full answer is Vincent van Gogh.')).toBeTruthy();
  });

  it('says a typo was accepted, and how the answer is spelled', async () => {
    await play(painter, typed('Vincent van Goh'), true);
    expect(screen.getByText('Accepted with a typo. It’s spelled Vincent van Gogh.')).toBeTruthy();
  });

  it('gives the explanation the alias or typo line, and the words its heading reads', () => {
    const { answerNote } = rendererOf(painter);
    const note = (text: string) => answerNote?.(painter, typed(text), specMvpTunables);
    expect(note('van Gogh')).toEqual({
      line: 'The full answer is Vincent van Gogh.',
      said: 'Correct. The full answer is Vincent van Gogh.',
    });
    expect(note('Vincent van Goh')).toEqual({
      line: 'Accepted with a typo. It’s spelled Vincent van Gogh.',
      said: 'Correct, with a typo. It’s spelled Vincent van Gogh.',
    });
    expect(note('vincent van gogh')).toBeUndefined();
    expect(note('Claude Monet')).toBeUndefined();
  });

  it('adds no line for the first accepted answer, and gives the answer under a wrong one', async () => {
    await play(painter, typed('vincent van gogh'), true);
    expect(screen.queryByText(/full answer|typo/)).toBeNull();
    await screen.unmount();
    const { renderer } = await play(painter, typed('Claude Monet'), true);
    expect(screen.getByLabelText('Incorrect, your answer. Claude Monet.')).toBeTruthy();
    expect(screen.getByLabelText('Correct answer. Vincent van Gogh.')).toBeTruthy();
    expect(renderer.answerText(painter)).toBe('Vincent van Gogh');
  });
});

describe('ordering (QT-05, A11Y-09)', () => {
  const item = fixture('ordering');
  const rows = () => screen.getAllByRole('listitem');
  const labels = () => rows().map((row) => row.props.accessibilityLabel as string);
  const row = (name: string) => screen.getByRole('listitem', { name: new RegExp(`^${name},`) });
  const act$ = (name: string, actionName: string) =>
    fireEvent(row(name), 'accessibilityAction', { nativeEvent: { actionName } });
  const ordered = (order: string[]): Answer => ({ type: 'ordering', response: { order } });
  let said: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
  beforeEach(() => {
    said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  });
  afterEach(() => {
    said.mockRestore();
  });

  it('lists the rows as given, each with its place, under "Your order"', async () => {
    await play(item);
    // Not an accessible element itself, or iOS would hide the rows inside it.
    expect(screen.getByLabelText('Your order').props.role).toBe('list');
    expect(labels()).toEqual([
      'The Berlin Wall falls, 1 of 4',
      'The Wright brothers make the first powered flight, 2 of 4',
      'Apollo 11 lands on the Moon, 3 of 4',
      'The Second World War begins, 4 of 4',
    ]);
    expect(screen.getByText('Drag a row, or tap it and then tap its new place.')).toBeTruthy();
  });

  it('checks an untouched order as it stands (DS-04 decision 37)', async () => {
    const { onSubmit } = await play(item);
    await fireEvent.press(screen.getByRole('button', { name: 'Check answer' }));
    expect(onSubmit.mock.calls).toEqual([[ordered(['wall', 'flight', 'moon', 'war'])]]);
  });

  it('offers Move up and Move down, never past either end, and says each move', async () => {
    const { onSubmit } = await play(item);
    const actions = () =>
      rows().map((r) => (r.props.accessibilityActions as { label: string }[]).map((a) => a.label));
    expect(actions()).toEqual([
      ['Move down'],
      ['Move up', 'Move down'],
      ['Move up', 'Move down'],
      ['Move up'],
    ]);
    await act$('The Berlin Wall falls', 'moveDown');
    expect(said).toHaveBeenLastCalledWith('The Berlin Wall falls, moved down. Now 2 of 4.');
    await act$('The Second World War begins', 'moveUp');
    expect(said).toHaveBeenLastCalledWith('The Second World War begins, moved up. Now 3 of 4.');
    await fireEvent.press(screen.getByRole('button', { name: 'Check answer' }));
    expect(onSubmit.mock.calls).toEqual([[ordered(['flight', 'wall', 'war', 'moon'])]]);
  });

  it('moves a row by a tap on it, then a tap on its new place', async () => {
    const { onSubmit } = await play(item);
    await fireEvent.press(row('The Berlin Wall falls'));
    expect(row('The Berlin Wall falls').props.accessibilityLabel).toBe(
      'The Berlin Wall falls, 1 of 4, Selected to move',
    );
    expect(said).toHaveBeenLastCalledWith('The Berlin Wall falls, selected to move.');
    expect(screen.getByText('Now tap the place for The Berlin Wall falls.')).toBeTruthy();
    expect(screen.getByText('Tap a place')).toBeTruthy();
    expect(row('Apollo 11 lands on the Moon').props.accessibilityHint).toBe(
      'Double tap to put The Berlin Wall falls here.',
    );
    await fireEvent.press(row('The Second World War begins'));
    expect(said).toHaveBeenLastCalledWith('The Berlin Wall falls, now 4 of 4.');
    expect(screen.queryByText('Tap a place')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Check answer' }));
    expect(onSubmit.mock.calls).toEqual([[ordered(['flight', 'moon', 'war', 'wall'])]]);
  });

  it('moves a selected row with the arrow keys, and says each move', async () => {
    const { onSubmit } = await play(item);
    await pressKey('ArrowDown');
    expect(labels()[0]).toBe('The Berlin Wall falls, 1 of 4');
    await fireEvent.press(row('The Berlin Wall falls'));
    await pressKey('ArrowUp');
    await pressKey('ArrowDown');
    await pressKey('ArrowDown');
    expect(said).toHaveBeenLastCalledWith('The Berlin Wall falls, moved down. Now 3 of 4.');
    await fireEvent.press(screen.getByRole('button', { name: 'Check answer' }));
    expect(onSubmit.mock.calls).toEqual([[ordered(['flight', 'moon', 'wall', 'war'])]]);
  });

  it('moves no row past either end by the arrow keys, and says nothing', async () => {
    await play(item);
    await fireEvent.press(row('The Berlin Wall falls'));
    said.mockClear();
    await pressKey('ArrowUp');
    await fireEvent.press(row('The Berlin Wall falls'));
    await fireEvent.press(row('The Second World War begins'));
    said.mockClear();
    await pressKey('ArrowDown');
    expect(labels()).toEqual([
      'The Berlin Wall falls, 1 of 4',
      'The Wright brothers make the first powered flight, 2 of 4',
      'Apollo 11 lands on the Moon, 3 of 4',
      'The Second World War begins, 4 of 4, Selected to move',
    ]);
    expect(said).not.toHaveBeenCalled();
  });

  it('lets a selected row go quietly at a second tap on it', async () => {
    await play(item);
    await fireEvent.press(row('Apollo 11 lands on the Moon'));
    said.mockClear();
    await fireEvent.press(row('Apollo 11 lands on the Moon'));
    expect(screen.queryByText('Tap a place')).toBeNull();
    expect(labels()[2]).toBe('Apollo 11 lands on the Moon, 3 of 4');
    expect(said).not.toHaveBeenCalled();
  });

  it('keeps the keyboard on a row placed from the keyboard, and not after a tap', async () => {
    await play(item);
    const takesFocus = (name: string) => row(name).props.hasTVPreferredFocus as boolean;
    await fireEvent.press(row('The Berlin Wall falls'));
    await fireEvent.press(row('The Second World War begins'));
    expect(takesFocus('The Berlin Wall falls')).toBe(false);
    await fireEvent.press(row('The Berlin Wall falls'));
    expect(takesFocus('The Berlin Wall falls')).toBe(false);
    await fireEvent(row('Apollo 11 lands on the Moon'), 'focus');
    await fireEvent.press(row('Apollo 11 lands on the Moon'));
    expect(labels()[1]).toBe('The Berlin Wall falls, 2 of 4');
    expect(takesFocus('The Berlin Wall falls')).toBe(true);
  });

  it('keeps the screen reader on a moved row, at every move', async () => {
    const landedOn: unknown[] = [];
    const focused = jest
      .spyOn(AccessibilityInfo, 'sendAccessibilityEvent')
      .mockImplementation((element) => {
        landedOn.push((element as unknown as { props: object }).props);
      });
    await play(item);
    await act$('The Berlin Wall falls', 'moveDown');
    await act$('The Berlin Wall falls', 'moveDown');
    expect(landedOn).toEqual([
      expect.objectContaining({ accessibilityLabel: 'The Berlin Wall falls, 2 of 4' }),
      expect.objectContaining({ accessibilityLabel: 'The Berlin Wall falls, 3 of 4' }),
    ]);
    focused.mockRestore();
  });

  it('removes the moves once the order is sent, and keeps the order sent', async () => {
    await play(item, ordered(['flight', 'war', 'wall', 'moon']));
    expect(labels()[0]).toBe('The Wright brothers make the first powered flight, 1 of 4');
    for (const r of rows()) {
      expect(r.props.accessibilityActions).toEqual([]);
      expect(r).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: 'Check answer' })).toBeDisabled();
  });

  it('marks each row where the player put it, then shows the right order (DS-04 decision 39)', async () => {
    jest.useFakeTimers();
    await play(item, ordered(['flight', 'moon', 'war', 'wall']), true);
    expect(screen.getByText('Incorrect')).toBeTruthy();
    expect(labels()).toEqual([
      'The Wright brothers make the first powered flight, 1 of 4, Correct place',
      'Apollo 11 lands on the Moon, 2 of 4, Incorrect place, belongs at 3',
      'The Second World War begins, 3 of 4, Incorrect place, belongs at 2',
      'The Berlin Wall falls, 4 of 4, Correct place',
    ]);
    await act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(labels()).toEqual([
      'The Wright brothers make the first powered flight, 1 of 4, Correct place',
      'The Second World War begins, 2 of 4, Correct order',
      'Apollo 11 lands on the Moon, 3 of 4, Correct order',
      'The Berlin Wall falls, 4 of 4, Correct place',
    ]);
    jest.useRealTimers();
  });

  it('marks every row right for the right order, and gives the order in words', async () => {
    const { renderer } = await play(item, ordered(['flight', 'war', 'moon', 'wall']), true);
    expect(screen.getByText('Correct')).toBeTruthy();
    expect(labels().every((label) => label.endsWith(', Correct place'))).toBe(true);
    expect(renderer.answerText(item)).toBe(
      'The Wright brothers make the first powered flight, The Second World War begins, Apollo 11 lands on the Moon, The Berlin Wall falls',
    );
  });

  it('names the actions in the hint while a screen reader runs', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    await play(item);
    expect(
      await screen.findByText('Use the actions Move up and Move down to change the order.'),
    ).toBeTruthy();
  });
});

describe("time's up (DS-04 ruling 8, decisions 22, 34 and 41)", () => {
  it.each(['single_choice', 'true_false', 'image_choice'])(
    'locks every %s answer, then shows the right one with no mark of blame',
    async (type) => {
      const item = fixture(type);
      const { onSubmit, view } = await play(item, null);
      expect(screen.queryByText('Time’s up')).toBeNull();
      for (const tile of screen.getAllByRole('button')) await fireEvent.press(tile);
      expect(onSubmit).not.toHaveBeenCalled();
      const renderer = rendererOf(item);
      await view.rerender(
        <GestureHandlerRootView>
          <KeyListener />
          <renderer.Answers
            item={item}
            given={null}
            revealed
            tunables={specMvpTunables}
            onSubmit={onSubmit}
          />
        </GestureHandlerRootView>,
      );
      expect(screen.getByText('Time’s up')).toBeTruthy();
      const names = screen
        .getAllByRole('button')
        .map((tile) => tile.props.accessibilityLabel as string);
      expect(names.filter((name) => name.startsWith('Correct answer.'))).toHaveLength(1);
      expect(names.some((name) => name.includes('your answer'))).toBe(false);
    },
  );

  it('keeps the text typed, read-only and not checked, beside the answer', async () => {
    const item = fixture('type_answer');
    const { view, onSubmit, renderer } = await play(item);
    await fireEvent.changeText(screen.getByLabelText('Your answer'), 'Mercury');
    await view.rerender(
      <GestureHandlerRootView>
        <KeyListener />
        <renderer.Answers
          item={item}
          given={null}
          revealed
          tunables={specMvpTunables}
          onSubmit={onSubmit}
        />
      </GestureHandlerRootView>,
    );
    expect(screen.getByLabelText('Your answer').props.value).toBe('Mercury');
    expect(screen.getByText('Not checked. Time ran out first.')).toBeTruthy();
    expect(screen.getByText(renderer.answerText(item))).toBeTruthy();
    expect(screen.queryByText('Incorrect')).toBeNull();
  });

  it('shows the right order with no row marked for an ordering', async () => {
    const item = fixture('ordering');
    await play(item, null, true);
    expect(screen.getByText('Time’s up')).toBeTruthy();
    expect(
      screen.getAllByRole('listitem').map((row) => row.props.accessibilityLabel as string),
    ).toEqual([
      'The Wright brothers make the first powered flight, 1 of 4, Correct order',
      'The Second World War begins, 2 of 4, Correct order',
      'Apollo 11 lands on the Moon, 3 of 4, Correct order',
      'The Berlin Wall falls, 4 of 4, Correct order',
    ]);
  });
});

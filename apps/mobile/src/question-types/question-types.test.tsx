import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { SessionQuestion } from '@repo/contracts';
import { questionFixtures } from '@repo/contracts/fixtures';
import { specMvpTunables, type Answer } from '@repo/quiz-engine';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { rendererOf } from '.';
import '../lib/i18n';
import { setFontScale } from '../set-font-scale';

const fixture = (type: string) => {
  const item = questionFixtures.find(({ question }) => question.type === type);
  if (!item) throw new Error(`No fixture of ${type}`);
  return item;
};

async function play(item: SessionQuestion, given?: Answer, revealed = false) {
  const renderer = rendererOf(item);
  if (!renderer) throw new Error(`No renderer for ${item.question.type}`);
  const onSubmit = jest.fn<(answer: Answer) => void>();
  const view = await render(
    <renderer.Answers
      item={item}
      given={given}
      revealed={revealed}
      tunables={specMvpTunables}
      onSubmit={onSubmit}
    />,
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

  it('keeps the text in a field that no longer takes typing while it is checked', async () => {
    await play(painter, typed('van Gogh'));
    expect(field().props.editable).toBe(false);
    expect(field().props.value).toBe('van Gogh');
    expect(check()).toBeDisabled();
  });

  it('shows what was typed as the result, as text and not a control, and the full answer for an alias', async () => {
    await play(painter, typed('van Gogh'), true);
    expect(screen.queryByLabelText('Your answer')).toBeNull();
    expect(screen.queryByRole('button', { name: /van Gogh/ })).toBeNull();
    expect(screen.getByLabelText('Correct, your answer. van Gogh.')).toBeTruthy();
    expect(screen.getByText('The full answer is Vincent van Gogh.')).toBeTruthy();
  });

  it('says a typo was accepted, and how the answer is spelled', async () => {
    await play(painter, typed('Vincent van Goh'), true);
    expect(screen.getByText('Accepted with a typo. It’s spelled Vincent van Gogh.')).toBeTruthy();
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

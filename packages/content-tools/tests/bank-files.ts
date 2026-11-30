import { parseLocalDate } from '@repo/game-rules';
import type { BankFile } from '../src/index.ts';
import { common, record } from './typed-draft.ts';
import type { Draft } from './typed-draft.ts';

// Question files for the bank tests: drafts of each type, sound in every part a test doesn't set,
// and a draft written out as a file at its place in the content layout.

export const today = parseLocalDate('2026-11-30');

const letterAt = (index: number): string => String.fromCharCode(97 + index);

/** A single_choice draft whose first option is the correct one. */
export const choiceDraft = (id: string, contents: readonly string[]): Draft => ({
  ...common,
  id,
  question: {
    type: 'single_choice',
    payload: {
      options: contents.map((content, index) => ({ id: letterAt(index), content })),
    },
    key: { correctOptionId: 'a' },
  },
  factCheck: record([
    'key',
    ...contents.slice(1).map((_, index) => `option:${letterAt(index + 1)}`),
    'explanation',
  ]),
});

/** An image_choice draft whose first image is the correct one. */
export const imageDraft = (id: string, assetIds: readonly string[]): Draft => ({
  ...common,
  id,
  question: {
    type: 'image_choice',
    payload: {
      options: assetIds.map((assetId, index) => ({
        id: letterAt(index),
        image: { type: 'image', assetId, alt: `Picture ${String(index + 1)}` },
      })),
    },
    key: { correctOptionId: 'a' },
  },
  factCheck: record([
    'key',
    ...assetIds.slice(1).map((_, index) => `option:${letterAt(index + 1)}`),
    'explanation',
  ]),
});

/** An ordering draft whose answer is the items in reverse of the order written. */
export const orderingDraft = (id: string, contents: readonly string[]): Draft => {
  const ids = contents.map((_, index) => letterAt(index));
  return {
    ...common,
    id,
    question: {
      type: 'ordering',
      payload: { items: contents.map((content, index) => ({ id: ids[index], content })) },
      key: { order: [...ids].reverse() },
    },
    factCheck: record(['key', ...ids.map((item) => `item:${item}`), 'explanation']),
  };
};

/** A true_false draft. */
export const trueFalseDraft = (id: string): Draft => ({
  ...common,
  id,
  question: { type: 'true_false', payload: {}, key: { value: true } },
  factCheck: record(['key', 'explanation']),
});

/**
 * A draft as a question file. By default it sits where its domain and id say; JSON text is YAML
 * 1.2, so it is written as JSON.
 */
export const questionAt = (draft: Draft, path?: string): BankFile => ({
  path: path ?? `questions/${String(draft.domain)}/${String(draft.id)}.yaml`,
  kind: 'question',
  text: JSON.stringify(draft, null, 2),
});

import { describe, expect, it } from 'vitest';
import { validateBank } from '../src/index.ts';
import type { BankFile } from '../src/index.ts';
import { choiceDraft, orderingDraft, questionAt, today, trueFalseDraft } from './bank-files.ts';
import { typedDraft } from './typed-draft.ts';
import type { Draft } from './typed-draft.ts';

// Lint (a) without pairwise work: a bank of 3,000 questions validates well inside a minute. The
// bank is generated from a fixed seed, so every run checks the same files.

// The tests are compiled without Node's or the DOM's types; vitest prints through the console.
declare const console: { info: (message: string) => void };

/** A small seeded generator (mulberry32): the same numbers on every run and machine. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const alphabet = 'abcdefghijklmnopqrstuvwxyz';

const sizes = { typed: 1000, tolerant: 100, choice: 1800, ordering: 100, trueFalse: 100 };

/** 3,000 question files: 1,000 typed (100 with tolerance on), the rest of the other types. */
function generatedBank(): { files: BankFile[]; planted: number } {
  const next = seeded(20261201);
  const between = (low: number, high: number) => low + Math.floor(next() * (high - low + 1));
  const letter = () => alphabet.charAt(between(0, alphabet.length - 1));
  const word = (low: number, high: number) => {
    const text = Array.from({ length: between(low, high) }, letter).join('');
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  /** `text` with one letter changed: a real answer one typo away. */
  const typoOf = (text: string) => {
    const at = between(1, text.length - 1);
    const was = text.charAt(at);
    const other = alphabet.charAt((alphabet.indexOf(was) + between(1, 25)) % alphabet.length);
    return text.slice(0, at) + other + text.slice(at + 1);
  };

  let count = 0;
  const idOf = () => `perf-question-${String((count += 1)).padStart(4, '0')}`;
  const drafts: Draft[] = [];
  const neighbours: string[] = [];

  for (let typed = 0; typed < sizes.typed; typed += 1) {
    const answer = word(6, 14);
    const tolerant = typed < sizes.tolerant;
    const maxTypos = tolerant ? (answer.length >= 9 ? 2 : 1) : undefined;
    drafts.push({ ...typedDraft({ accepted: [answer, word(6, 14)], maxTypos }), id: idOf() });
    // Half the tolerant answers have a real answer within a typo elsewhere in the bank.
    if (tolerant && typed % 2 === 0) neighbours.push(typoOf(answer));
  }
  for (let choice = 0; choice < sizes.choice; choice += 1) {
    const options = [word(4, 12), neighbours[choice] ?? word(4, 12), word(4, 12), word(4, 12)];
    drafts.push(choiceDraft(idOf(), options));
  }
  for (let ordering = 0; ordering < sizes.ordering; ordering += 1) {
    drafts.push(orderingDraft(idOf(), [word(4, 10), word(4, 10), word(4, 10), word(4, 10)]));
  }
  for (let statement = 0; statement < sizes.trueFalse; statement += 1) {
    drafts.push(trueFalseDraft(idOf()));
  }
  return { files: drafts.map((draft) => questionAt(draft)), planted: neighbours.length };
}

describe('validateBank at scale', () => {
  it('3,000 questions, 1,000 typed and 100 of those with tolerance on, validate in under 60 s', () => {
    const { files, planted } = generatedBank();
    expect(files).toHaveLength(3000);

    const started = Date.now();
    const report = validateBank({ files }, { today });
    const elapsed = Date.now() - started;
    console.info(`validateBank: ${String(files.length)} questions in ${String(elapsed)} ms`);

    expect(report.files).toHaveLength(3000);
    const near = report.files.flatMap((file) =>
      file.issues.filter((issue) => issue.code === 'typed.near_neighbour'),
    );
    expect(near.length).toBeGreaterThanOrEqual(planted);
    expect(elapsed).toBeLessThan(60_000);
  }, 120_000);
});

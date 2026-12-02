import type { Block } from '@repo/content-blocks';
import { gradeAnswer, mvpRegistry, normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import type { Question } from '@repo/quiz-engine';
import { quoted } from '../helpers.ts';
import { assertBuiltKey } from '../build.ts';
import { countryNames } from '../data/region-codes.ts';
import { elementNameUsSpellings, elementNames } from '../data/word-lists.ts';
import type { Issue } from '../issues.ts';
import { contentPolicy } from '../policy.ts';
import type { QuestionFile } from '../schemas.ts';
import { visibleText } from '../text.ts';
import { typeMap } from '../types.ts';

// Lint (a) (TA-01, EG-35, EG-36): a real answer, from the word lists or the bank, that a key with
// tolerance on grades correct without listing it. Grading every answer against every key grows
// with the square of the bank. Instead each candidate is indexed under every string reached by
// deleting up to two code points, and an accepted entry looks up its own such strings. Two strings
// within k edits (an insert, a delete, a substitution or a swap of neighbours, one each) always
// share a string reached by at most k deletions from each, so the index misses nothing in reach.
// The index only chooses what to grade: every verdict is `gradeAnswer`'s, on the built key.
//
// The lint runs in two parts (the PM's second review, fix A). The word lists need no other file,
// so `validateQuestion` looks them up, and a file alone refuses a key EG-35 forbids before it can
// build. The bank's own answers need the other files, so `validateBank` looks those up, leaving
// out every text a word list already holds: one issue per neighbour, never one from each part.

const articles = specMvpTunables.type_answer.articles;

const normalize = (text: string, locale: string): string =>
  normalizeAnswerText(text, locale, articles);

type TypedQuestion = Extract<Question, { type: 'type_answer' }>;

export interface NeighbourCandidate {
  /** As written: what a player would type. */
  readonly text: string;
  /** Where it comes from, named in the message: `countries`, `elements` or `question <id>`. */
  readonly source: string;
  /** The locale its text is normalized in. The word lists are English: `en` when absent. */
  readonly locale?: string;
}

export interface IndexedCandidate extends NeighbourCandidate {
  /** Its text normalized once, in its own locale. */
  readonly normalized: string;
}

export interface NeighbourIndex {
  /** The most deletions a candidate is indexed under, and so the most edits a lookup reaches. */
  readonly maxEdits: 1 | 2;
  /** The candidates kept, one per normalized text: the first given wins. */
  readonly candidates: readonly IndexedCandidate[];
  /** Each string reached by deleting up to `maxEdits` code points, and the candidates reaching it. */
  readonly variants: ReadonlyMap<string, readonly number[]>;
}

/** `text` with one code point deleted, at each place in turn. */
function oneDeleted(text: string): string[] {
  const variants: string[] = [];
  let start = 0;
  for (const point of text) {
    const end = start + point.length;
    variants.push(text.slice(0, start) + text.slice(end));
    start = end;
  }
  return variants;
}

/** Every string reached from `text` by deleting up to `deletions` code points, `text` included. */
function deletionVariants(text: string, deletions: number): Set<string> {
  const reached = new Set([text]);
  let frontier = [text];
  for (let step = 0; step < deletions; step += 1) {
    const next: string[] = [];
    for (const variant of frontier.flatMap(oneDeleted)) {
      if (reached.has(variant)) continue;
      reached.add(variant);
      next.push(variant);
    }
    frontier = next;
  }
  return reached;
}

/**
 * Indexes `candidates`, each normalized once, under every string reached by deleting up to
 * `maxEdits` code points. With `lengths`, the normalized lengths (in code points) of the entries
 * that will be looked up, a candidate is kept only when its own length is within `maxEdits` of
 * one of them: no other candidate can be within `maxEdits` edits of a lookup.
 */
export function neighbourIndex(
  candidates: readonly NeighbourCandidate[],
  maxEdits: 1 | 2,
  lengths?: Iterable<number>,
): NeighbourIndex {
  const asked = lengths === undefined ? undefined : new Set(lengths);
  const inReach = (length: number): boolean => {
    if (asked === undefined) return true;
    for (let difference = -maxEdits; difference <= maxEdits; difference += 1) {
      if (asked.has(length + difference)) return true;
    }
    return false;
  };

  const kept: IndexedCandidate[] = [];
  const seen = new Set<string>();
  const variants = new Map<string, number[]>();
  for (const candidate of candidates) {
    const normalized = normalize(candidate.text, candidate.locale ?? 'en');
    if (normalized === '' || seen.has(normalized) || !inReach(Array.from(normalized).length)) {
      continue;
    }
    seen.add(normalized);
    const at = kept.push({ ...candidate, normalized }) - 1;
    for (const variant of deletionVariants(normalized, maxEdits)) {
      const indices = variants.get(variant);
      if (indices === undefined) variants.set(variant, [at]);
      else indices.push(at);
    }
  }
  return { maxEdits, candidates: kept, variants };
}

/**
 * The candidates that share a string with `normalized` (a text as `normalizeAnswerText` returns
 * it) within `edits` deletions, in the order they were indexed: every candidate within `edits`
 * edits of it, and a few more. `edits` above the index's `maxEdits` reaches only `maxEdits`.
 */
export function candidatesNear(
  index: NeighbourIndex,
  normalized: string,
  edits: number,
): IndexedCandidate[] {
  const found = new Set<number>();
  for (const variant of deletionVariants(normalized, Math.min(edits, index.maxEdits))) {
    for (const at of index.variants.get(variant) ?? []) found.add(at);
  }
  return [...found].sort((a, b) => a - b).flatMap((at) => index.candidates[at] ?? []);
}

// The real answers

const PARENTHETICAL = /\s*\(([^()]*)\)\s*/u;

/**
 * A country's name as CLDR writes it and as a player may type it: "&" read as "and", and a name
 * and its parenthetical each on their own, so "Myanmar (Burma)" also gives "Myanmar" and "Burma".
 */
function countryForms(name: string): string[] {
  const inside = PARENTHETICAL.exec(name)?.[1];
  const forms =
    inside === undefined ? [name] : [name, name.replace(PARENTHETICAL, ' ').trim(), inside];
  return forms.flatMap((form) =>
    form.includes('&') ? [form, form.replaceAll('&', 'and')] : [form],
  );
}

const wordLists: readonly NeighbourCandidate[] = Object.freeze([
  ...countryNames.flatMap(countryForms).map((text) => ({ text, source: 'countries' })),
  ...[...elementNames, ...elementNameUsSpellings].map((text) => ({ text, source: 'elements' })),
]);

/** Every country name in every form, normalized: what `typed.near_place` needs both sides to be. */
const countries: ReadonlySet<string> = new Set(
  wordLists.filter(({ source }) => source === 'countries').map(({ text }) => normalize(text, 'en')),
);

/** Every word-list text, normalized: the part of the lint `validateQuestion` runs. */
const wordListTexts: ReadonlySet<string> = new Set(
  wordLists.map(({ text }) => normalize(text, 'en')),
);

/**
 * The bank's real answers lint (a) looks among (ADR 0083): file by file, each typed question's
 * accepted entries and each option's and item's visible text, in its locale. A text that
 * normalizes to a word-list entry is left out, as `wordListNeighbours` already looks it up.
 */
export function neighbourCandidates(files: readonly QuestionFile[]): NeighbourCandidate[] {
  return files.flatMap(({ id, locale, question }) => {
    const source = `question ${id}`;
    const texts = [
      ...(question.type === 'type_answer' ? question.key.accepted : []),
      ...typeMap[question.type]
        .entries(question)
        .map(({ blocks }) => visibleText(blocks as readonly Block[])),
    ];
    return texts
      .filter((text) => !wordListTexts.has(normalize(text, locale)))
      .map((text) => ({ text, source, locale }));
  });
}

// The lint

/**
 * What lint (a) looks up for a built question: each accepted entry of a typed key with tolerance
 * on, normalized in the file's locale. None for any other key.
 */
export function toleranceEntries(file: QuestionFile, built: Question): string[] {
  assertBuiltKey(built);
  if (built.type !== 'type_answer' || (built.key.maxTypos ?? 0) === 0) return [];
  return built.key.accepted.map((entry) => normalize(entry, file.locale));
}

/** The question with `entry` as its one accepted entry: rejected, maxTypos and numeric as they are. */
const acceptingOnly = (question: TypedQuestion, entry: string): TypedQuestion => ({
  ...question,
  key: { ...question.key, accepted: [entry] },
});

/** The question with nothing rejected. */
function withoutRejected(question: TypedQuestion): TypedQuestion {
  const key = { ...question.key };
  delete key.rejected;
  return { ...question, key };
}

const nearNeighbour = (at: number, entry: string, neighbour: IndexedCandidate): Issue => ({
  code: 'typed.near_neighbour',
  severity: 'warning',
  path: ['question', 'key', 'accepted', at],
  message: `${quoted(neighbour.text)} (${neighbour.source}) is a real answer, and the grader accepts it as a typo of ${quoted(entry)}. List it under rejected, or set maxTypos to 0.`,
  rules: ['TA-01', 'EG-36'],
});

const nearPlace = (at: number, entry: string, neighbour: IndexedCandidate): Issue => ({
  code: 'typed.near_place',
  severity: 'error',
  path: ['question', 'key', 'accepted', at],
  message: `${quoted(neighbour.text)} (${neighbour.source}) is another place, and the grader would accept it as a typo of ${quoted(entry)}. Listing it under rejected doesn't clear this: a place a typo away from another stays exact. Set maxTypos to 0.`,
  rules: ['EG-35'],
});

/**
 * Lint (a) for one question and the question built from it (`buildForRules`, in the bank): each
 * real answer in `index` that the key grades correct without listing it. Each hit is graded on the
 * key of the entry whose lookup found it, with that entry alone accepted, so the issue names the
 * entry it is a typo of; the whole key accepts a text exactly when one of its entries alone does,
 * and the index reaches every text in reach, so nothing is lost. At most one issue per neighbour,
 * at the first entry that accepts it. When that entry and the neighbour are both country names, it
 * is graded again with nothing rejected, and correct there is `typed.near_place` (EG-35), which
 * wins over `typed.near_neighbour`. A question's own entries are never its neighbours: each equals
 * one of its accepted entries once normalized. An unbuilt typed key throws (`assertBuiltKey`).
 */
export function nearNeighbours(
  file: QuestionFile,
  built: Question,
  index: NeighbourIndex,
): Issue[] {
  const entries = toleranceEntries(file, built);
  if (built.type !== 'type_answer' || entries.length === 0) return [];

  const context = { locale: file.locale, tunables: specMvpTunables };
  const accepts = (question: TypedQuestion, text: string): boolean =>
    gradeAnswer(mvpRegistry, question, { type: 'type_answer', response: { text } }, context)
      .status === 'correct';
  const own = new Set(entries);
  const reach = built.key.maxTypos ?? 0;

  const found = new Map<IndexedCandidate, Issue>();
  built.key.accepted.forEach((entry, at) => {
    const normalized = entries[at] ?? '';
    if (normalized === '') return;
    const isCountry = countries.has(normalized);
    const alone = acceptingOnly(built, entry);
    for (const neighbour of candidatesNear(index, normalized, reach)) {
      if (own.has(normalize(neighbour.text, file.locale))) continue;
      const bothPlaces = isCountry && neighbour.source === 'countries';
      const earlier = found.get(neighbour);
      if (earlier !== undefined && (earlier.code === 'typed.near_place' || !bothPlaces)) continue;
      if (bothPlaces && accepts(withoutRejected(alone), neighbour.text)) {
        found.set(neighbour, nearPlace(at, entry, neighbour));
      } else if (earlier === undefined && accepts(alone, neighbour.text)) {
        found.set(neighbour, nearNeighbour(at, entry, neighbour));
      }
    }
  });
  return [...found.values()];
}

/** The word lists' index, built on first use: every file looks up the same one. */
let wordListIndex: NeighbourIndex | undefined;

/**
 * Lint (a) against the word lists alone, which `validateQuestion` runs on every file: the
 * `typed.near_place` and `typed.near_neighbour` a country or an element name gives, with the codes
 * and messages `nearNeighbours` gives. The bank's own answers are `validateBank`'s part.
 */
export function wordListNeighbours(file: QuestionFile, built: Question): Issue[] {
  if (toleranceEntries(file, built).length === 0) return [];
  wordListIndex ??= neighbourIndex(wordLists, contentPolicy.typing.typoReach);
  return nearNeighbours(file, built, wordListIndex);
}

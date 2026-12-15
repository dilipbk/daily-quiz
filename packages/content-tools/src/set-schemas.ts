import * as z from 'zod';
import type { Issue } from './issues.ts';
import { categoryIssues } from './rules/labels.ts';
import {
  bidiControls,
  invisibleCharactersAnywhere,
  replacementCharactersAnywhere,
} from './rules/wording.ts';
import { dateSchema, identitySchema, idSchema } from './schemas.ts';
import { issuesFromZod, plainMessages } from './zod-issues.ts';

// The shapes of a quiz, a collection and a daily set as authors write them (shared context, "The
// file format"). Ids, dates and identities are the question file's own; the labels of a quiz are
// plain text here and `categoryIssues` checks them after the shape, as for a question. Every
// string is checked for direction controls and characters no one can see, whether or not the shape
// parses: each string of a daily set has a pattern, so a control there fails the shape too, and
// only this check says why. A replacement character (U+FFFD) warns in every string too.

const titleSchema = z.string().min(1).max(120);
const descriptionSchema = z.string().min(1).max(500);
const idList = z.array(idSchema).min(1);

const quizShapeSchema = z.strictObject({
  id: idSchema,
  locale: z.string(),
  title: titleSchema,
  description: descriptionSchema.optional(),
  domain: z.string(),
  topic: z.string().optional(),
  drafter: identitySchema,
  /** Question ids, in play order. */
  questions: idList,
});

const addCategoryIssues = (file: z.output<typeof quizShapeSchema>, context: z.RefinementCtx) => {
  for (const found of categoryIssues(file)) {
    context.addIssue({
      code: 'custom',
      path: found.path,
      message: found.message,
      params: { issueCode: found.code, rules: found.rules },
    });
  }
};

/** A quiz file: the shape, then the label rules, with the codes and messages `validateBank` gives. */
export const quizFileSchema = quizShapeSchema.superRefine(addCategoryIssues);

export const collectionFileSchema = z.strictObject({
  slug: idSchema,
  title: titleSchema,
  description: descriptionSchema.optional(),
  /** Quiz ids. */
  quizzes: idList,
});

export const dailyFileSchema = z.strictObject({
  date: dateSchema,
  drafter: identitySchema,
  /** Raised to publish the daily again after one of its questions was corrected (ADR 0119). */
  revision: z.int().min(1).optional(),
  /** Question ids, in play order. */
  questions: idList,
});

export type QuizFile = z.output<typeof quizShapeSchema>;
export type CollectionFile = z.output<typeof collectionFileSchema>;
export type DailyFile = z.output<typeof dailyFileSchema>;

export interface SetValidation<File> {
  /** Present when the shape parsed; the file may still hold label or text issues, among `issues`. */
  readonly file?: File;
  readonly issues: readonly Issue[];
}

/**
 * A set file's value through its schema, and its text checked (review item 6); each issue has a
 * code and a path, and no place yet.
 */
function readShape<File>(schema: z.ZodType<File>, value: unknown): SetValidation<File> {
  const parsed = schema.safeParse(value, { error: plainMessages });
  const text = [
    ...bidiControls(value),
    ...invisibleCharactersAnywhere(value),
    ...replacementCharactersAnywhere(value),
  ];
  return parsed.success
    ? { file: parsed.data, issues: text }
    : { issues: [...issuesFromZod(parsed.error.issues, value), ...text] };
}

export const validateQuiz = (value: unknown): SetValidation<QuizFile> => {
  const read = readShape(quizShapeSchema, value);
  return read.file === undefined
    ? read
    : { file: read.file, issues: [...read.issues, ...categoryIssues(read.file)] };
};

export const validateCollection = (value: unknown): SetValidation<CollectionFile> =>
  readShape(collectionFileSchema, value);

export const validateDaily = (value: unknown): SetValidation<DailyFile> =>
  readShape(dailyFileSchema, value);

import { stringify } from 'yaml';
import type * as z from 'zod';
import { oneOf } from './issues.ts';
import type { Issue, IssueCode } from './issues.ts';
import { valueAt } from './path.ts';
import type { Path } from './path.ts';

// Reading zod's issues as the pipeline's: plain messages and a stable code for each. A rule with a
// code of its own carries it in `params`, where `issuesFromZod` reads it.

interface CodedParams {
  readonly issueCode: IssueCode;
  readonly rules: readonly string[];
}

const isCoded = (params: unknown): params is CodedParams =>
  typeof valueAt(params, ['issueCode']) === 'string' && Array.isArray(valueAt(params, ['rules']));

// Messages: plain English with the fix, for every zod default this package's schemas can raise.

const kinds: Record<string, string> = {
  array: 'a list',
  boolean: 'true or false',
  int: 'a whole number',
  number: 'a number',
  object: 'a mapping of fields',
  string: 'text',
};

const kindOf = (value: unknown): string => {
  if (value === null || value === undefined) return 'nothing';
  return kinds[Array.isArray(value) ? 'array' : typeof value] ?? typeof value;
};

/** The messages zod would otherwise give in its own words. A schema's own message wins. */
export const plainMessages: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case 'invalid_type':
      return `Expected ${kinds[issue.expected] ?? issue.expected}, found ${kindOf(issue.input)}.`;
    case 'too_small': {
      const minimum = String(issue.minimum);
      if (issue.origin === 'string') {
        return minimum === '1'
          ? 'Write something here: it may not be empty.'
          : `Write at least ${minimum} characters.`;
      }
      if (issue.origin === 'array') return `List at least ${minimum === '1' ? 'one' : minimum}.`;
      return `Use ${minimum} or more.`;
    }
    case 'too_big': {
      const maximum = String(issue.maximum);
      if (issue.origin === 'string') return `Keep this to ${maximum} characters or fewer.`;
      if (issue.origin === 'array') return `List at most ${maximum}.`;
      return `Use ${maximum} or less.`;
    }
    case 'invalid_value':
      return `Use ${oneOf(issue.values.map(String))}.`;
    default:
      return undefined;
  }
};

// Reading zod's issues

/**
 * A number or `true`/`false` where text belongs: YAML read an unquoted value as something else.
 * The message says what YAML read, and never offers that value as the text to write: `007` read
 * as 7, and writing "7" would keep the change.
 */
export const notTextIssue = (path: Path, value: number | boolean): Issue => ({
  code: 'schema.not_text',
  severity: 'error',
  path,
  message:
    typeof value === 'number'
      ? `Put this in quotes exactly as you meant it, for example "007" or "1.50". YAML read it as the number ${stringify(value).trim()}.`
      : `Put this in quotes exactly as you meant it. YAML read it as the value ${String(value)}, not as text.`,
  rules: [],
});

const expectsText = (issue: z.core.$ZodIssue): boolean => {
  if (issue.code === 'invalid_type') return issue.expected === 'string';
  if (issue.code !== 'invalid_union') return false;
  return issue.errors.some((branch) =>
    branch.some(
      (inner) =>
        inner.code === 'invalid_type' && inner.expected === 'string' && inner.path.length === 0,
    ),
  );
};

export interface ZodReading {
  /** Where the parsed value sits in the file. */
  readonly prefix?: Path;
  /** The code of an issue with none of its own: the file's schema, or the engine's. */
  readonly fallback?: 'schema.invalid_value' | 'question.invalid';
}

function explain(
  issue: z.core.$ZodIssue,
  root: unknown,
  { prefix = [], fallback = 'schema.invalid_value' }: ZodReading,
): Issue[] {
  const path: Path = issue.path.map((key) => (typeof key === 'symbol' ? String(key) : key));
  const at = (
    code: IssueCode,
    message: string,
    where: Path = path,
    rules: readonly string[] = [],
  ) => ({
    code,
    severity: 'error' as const,
    path: [...prefix, ...where],
    message,
    rules: [...rules],
  });

  switch (issue.code) {
    case 'unrecognized_keys':
      return issue.keys.map((key) =>
        at(
          'schema.unknown_field',
          `"${key}" is not a field here. Remove it, or check its spelling.`,
          [...path, key],
        ),
      );

    // A value of the wrong kind, or none: zod reports an absent enum as `invalid_value`.
    case 'invalid_type':
    case 'invalid_union':
    case 'invalid_value': {
      const value = valueAt(root, path);
      const field = path.at(-1);
      if (value === undefined && typeof field === 'string') {
        return [at('schema.missing_field', `Add "${field}": it is required.`)];
      }
      if ((typeof value === 'number' || typeof value === 'boolean') && expectsText(issue)) {
        return [notTextIssue([...prefix, ...path], value)];
      }
      return [at(fallback, issue.message)];
    }

    case 'custom':
      return [
        isCoded(issue.params)
          ? at(issue.params.issueCode, issue.message, path, issue.params.rules)
          : at(fallback, issue.message),
      ];

    default:
      return [at(fallback, issue.message)];
  }
}

/**
 * zod's issues as the pipeline's, each with a stable code: an unknown key is `unknown_field` per
 * key, an absent value `missing_field`, a number or boolean where text belongs `not_text`, a rule
 * with a code of its own that code, and anything else `fallback` with the message as written.
 */
export const issuesFromZod = (
  issues: readonly z.core.$ZodIssue[],
  root: unknown,
  reading: ZodReading = {},
): Issue[] => issues.flatMap((issue) => explain(issue, root, reading));

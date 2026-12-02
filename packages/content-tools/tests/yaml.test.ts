import { blocksSchema } from '@repo/content-blocks';
import { mvpRegistry } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import { readYaml } from '../src/index.ts';
import { metadataKeys } from '../src/policy.ts';
import { questionShapeSchema } from '../src/schemas.ts';
import { collectionFileSchema, dailyFileSchema, quizFileSchema } from '../src/set-schemas.ts';

/** Every key of every object schema inside `schema`, however deep: shapes, arrays, unions, wrappers. */
function schemaKeys(
  schema: unknown,
  seen = new Set<unknown>(),
  keys = new Set<string>(),
): Set<string> {
  if (typeof schema !== 'object' || schema === null || seen.has(schema)) return keys;
  seen.add(schema);
  if (Array.isArray(schema)) {
    schema.forEach((item) => schemaKeys(item, seen, keys));
    return keys;
  }
  const def = (schema as { _zod?: { def?: Record<string, unknown> } })._zod?.def;
  if (def === undefined) return keys;
  for (const [name, value] of Object.entries(def)) {
    if (name === 'shape' && typeof value === 'object' && value !== null) {
      for (const [key, inner] of Object.entries(value)) {
        keys.add(key);
        schemaKeys(inner, seen, keys);
      }
    } else if (Array.isArray(value)) {
      value.forEach((item) => schemaKeys(item, seen, keys));
    } else {
      schemaKeys(value, seen, keys);
    }
  }
  return keys;
}

/**
 * Every key, however deep, whose value can be a string: a string, an enum or a string literal,
 * through wrappers, arrays, unions and pipes. Objects and records are walked for their own keys.
 */
function stringKeys(
  schema: unknown,
  seen = new Set<unknown>(),
  keys = new Set<string>(),
): Set<string> {
  const holdsString = (node: unknown, visited = new Set<unknown>()): boolean => {
    const def = (node as { _zod?: { def?: Record<string, unknown> } } | null)?._zod?.def;
    if (def === undefined || visited.has(node)) return false;
    visited.add(node);
    if (def.type === 'string' || def.type === 'template_literal') return true;
    if (def.type === 'enum') {
      return Object.values(def.entries as object).some((entry) => typeof entry === 'string');
    }
    if (def.type === 'literal') return (def.values as unknown[]).some((v) => typeof v === 'string');
    if (def.type === 'object' || def.type === 'record') return false;
    const inner = [def.innerType, def.element, def.in, def.out, def.left, def.right, def.valueType];
    const many = [...((def.options ?? []) as unknown[]), ...((def.items ?? []) as unknown[])];
    return [...inner, ...many].some((child) => holdsString(child, visited));
  };
  if (typeof schema !== 'object' || schema === null || seen.has(schema)) return keys;
  seen.add(schema);
  if (Array.isArray(schema)) {
    schema.forEach((item) => stringKeys(item, seen, keys));
    return keys;
  }
  const def = (schema as { _zod?: { def?: Record<string, unknown> } })._zod?.def;
  if (def === undefined) return keys;
  for (const [name, value] of Object.entries(def)) {
    if (name === 'shape' && typeof value === 'object' && value !== null) {
      for (const [key, inner] of Object.entries(value)) {
        if (holdsString(inner)) keys.add(key);
        stringKeys(inner, seen, keys);
      }
    } else if (Array.isArray(value)) {
      value.forEach((item) => stringKeys(item, seen, keys));
    } else {
      stringKeys(value, seen, keys);
    }
  }
  return keys;
}

const codes = (text: string): string[] => readYaml(text).issues.map((issue) => issue.code);

describe('readYaml', () => {
  it('file.empty: an empty file and a comments-only file give one issue at the top', () => {
    for (const text of ['', '\n  \n', '# nothing here\n# at all\n']) {
      const result = readYaml(text);
      expect(result.value).toBeUndefined();
      expect(result.issues).toEqual([
        {
          code: 'file.empty',
          severity: 'error',
          path: [],
          message: 'The file is empty or has only comments.',
          rules: [],
          line: 1,
          column: 1,
        },
      ]);
    }
  });

  it('yaml.duplicate_key: a repeated key is refused at its line', () => {
    const result = readYaml('a: 1\na: 2\n');
    expect(result.value).toBeUndefined();
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({
      code: 'yaml.duplicate_key',
      severity: 'error',
      line: 2,
      column: 1,
    });
    expect(result.issues[0]?.message).toBe('This key appears twice in the same mapping. Keep one.');
  });

  it('yaml.multiple_documents: a second document is refused, in plain words', () => {
    const result = readYaml('a: 1\n---\nb: 2\n');
    expect(result.issues.map(({ code, message }) => ({ code, message }))).toEqual([
      {
        code: 'yaml.multiple_documents',
        message: 'This file holds more than one YAML document. Keep one item per file.',
      },
    ]);
  });

  it('yaml.alias: an anchor and an alias are each refused with their own place', () => {
    const result = readYaml('a: &x [1]\nb: *x\n');
    expect(result.value).toBeUndefined();
    const aliasIssues = result.issues.filter((issue) => issue.code === 'yaml.alias');
    expect(aliasIssues.map((issue) => issue.line)).toEqual([1, 2]);
    expect(aliasIssues.every((issue) => issue.column !== undefined)).toBe(true);
  });

  it('yaml.tag: !!binary and !!js/function are refused', () => {
    const binary = readYaml('a: !!binary aGk=\n');
    expect(binary.value).toBeUndefined();
    expect(binary.issues.map((issue) => issue.code)).toEqual(['yaml.tag']);
    expect(binary.issues[0]?.line).toBe(1);
    const fn = readYaml('a: !!js/function "function(){}"\n');
    expect(fn.value).toBeUndefined();
    expect(fn.issues.map((issue) => issue.code)).toContain('yaml.tag');
    expect(codes('a: !!str hi\n')).toEqual(['yaml.tag']);
  });

  it('yaml.syntax: tab indentation is a one-line syntax issue', () => {
    const result = readYaml('a:\n\tb: 1\n');
    expect(result.value).toBeUndefined();
    expect(result.issues.length).toBeGreaterThan(0);
    for (const issue of result.issues) {
      expect(issue.code).toBe('yaml.syntax');
      expect(issue.message).not.toContain('\n');
      expect(issue.line).toBe(2);
    }
    expect(result.issues[0]?.message).toBe('Tabs are not allowed as indentation.');
  });

  it("yaml.syntax: the parser's place is the issue's line and column, never part of the message", () => {
    for (const source of ['a: [1\n', 'a: "x\n', 'a:\n\tb: 1\n', 'a: 1\na: 2\n']) {
      for (const issue of readYaml(source).issues) {
        expect(issue.message).not.toMatch(/ at line \d+, column \d+/u);
        expect(issue.message).not.toMatch(/:$/u);
      }
    }
  });

  it('BOM and CRLF: the value is read and a block scalar has newlines only', () => {
    const result = readYaml('\uFEFFa: |\r\n  one\r\n  two\r\nb: 1\r\n');
    expect(result.issues).toEqual([]);
    expect(result.value).toEqual({ a: 'one\ntwo\n', b: 1 });
  });

  it('regionTags: [NO] stays the string "NO", and a date stays a string', () => {
    const result = readYaml('regionTags: [NO, GB]\nwhen: 2026-11-21\n');
    expect(result.issues).toEqual([]);
    expect(result.value).toEqual({ regionTags: ['NO', 'GB'], when: '2026-11-21' });
  });

  it('a quoted "!important" and \'&co\' are plain strings, not a tag or an anchor', () => {
    const result = readYaml('a: "!important"\nb: \'&co\'\n');
    expect(result.issues).toEqual([]);
    expect(result.value).toEqual({ a: '!important', b: '&co' });
  });

  it('accepted: [1.50] reads as the number 1.5 (Task 4 refuses numbers in text fields)', () => {
    expect(readYaml('accepted: [1.50]\n').value).toEqual({ accepted: [1.5] });
  });

  const text = 'key:\n  accepted:\n    - one\n    - two: 2\nother: x\n';

  it('locate: a nested path gives its line and column, one-based', () => {
    const reading = readYaml(text);
    const locate = (path: (string | number)[]) => reading.locate(path);
    expect(locate(['key', 'accepted', 0])).toEqual({ line: 3, column: 7 });
    expect(locate(['key', 'accepted', 1, 'two'])).toEqual({ line: 4, column: 12 });
    expect(locate(['other'])).toEqual({ line: 5, column: 8 });
    expect(locate([])).toEqual({ line: 1, column: 1 });
  });

  it('locate: a path deeper than the document gives its nearest existing ancestor', () => {
    const reading = readYaml(text);
    const locate = (path: (string | number)[]) => reading.locate(path);
    expect(locate(['key', 'accepted', 0, 'deeper', 'still'])).toEqual({ line: 3, column: 7 });
    expect(locate(['key', 'missing'])).toEqual(locate(['key']));
    expect(locate(['nothing', 'here'])).toEqual({ line: 1, column: 1 });
  });

  it('locate: never returns undefined or NaN, even for an empty or broken file', () => {
    for (const source of ['', 'a: 1\na: 2\n', 'a:\n\tb']) {
      const place = readYaml(source).locate(['x', 0]);
      expect(Number.isInteger(place.line) && place.line >= 1).toBe(true);
      expect(Number.isInteger(place.column) && place.column >= 1).toBe(true);
    }
  });
});

describe('yaml.comment_cuts_text (item 3)', () => {
  const found = (text: string) => readYaml(text).issues;

  it('a "#" after a space in a plain prompt cuts the text: error at the value, with the kept text', () => {
    const issues = found('prompt: Which song reached #1 in 1985?\n');
    expect(issues).toEqual([
      {
        code: 'yaml.comment_cuts_text',
        severity: 'error',
        path: [],
        message:
          '"#" after a space starts a comment, so this text ends at "Which song reached". Put the whole value in quotes.',
        rules: [],
        line: 1,
        column: 9,
      },
    ]);
  });

  it('the same prompt in quotes is clean, and the value is whole', () => {
    for (const text of [
      'prompt: "Which song reached #1 in 1985?"\n',
      "prompt: 'Which song reached #1 in 1985?'\n",
      'prompt: Which song reached #1 in 1985?\n'.replace('Which', '"Which').replace('?', '?"'),
      'prompt: Song number#1 in 1985\n',
    ]) {
      expect(found(text)).toEqual([]);
    }
    expect(readYaml('prompt: "Which song reached #1 in 1985?"\n').value).toEqual({
      prompt: 'Which song reached #1 in 1985?',
    });
  });

  it('a metadata key may carry a comment', () => {
    expect(found('difficulty: easy # first pass\n')).toEqual([]);
    expect(found('id: a-b # note\nlocale: en # note\n')).toEqual([]);
  });

  it('ids and labels from fixed lists are metadata, at any depth (I1)', () => {
    expect(found('question:\n  key:\n    correctOptionId: b # Mars\n')).toEqual([]);
    expect(found('question:\n  payload:\n    format: text # typed\n')).toEqual([]);
    expect(found('factCheck:\n  checked:\n    - part: key # the key\n')).toEqual([]);
    expect(found('question:\n  key:\n    order:\n      - a # first\n')).toEqual([]);
    expect(found('prompt:\n  - type: code\n    language: python # the language\n')).toEqual([]);
    expect(found('prompt:\n  - type: text\n    marks:\n      - bold # strong\n')).toEqual([]);
  });

  it('a code block source is text a player reads: a comment cuts it (C1)', () => {
    const issues = found('prompt:\n  - type: code\n    source: print("Mars")  # the red one\n');
    expect(issues.map((issue) => issue.code)).toEqual(['yaml.comment_cuts_text']);
    // The record's source is an integer: nothing is cut.
    expect(found('factCheck:\n  checked:\n    - { part: key, source: 1 } # note\n')).toEqual([]);
    expect(found('factCheck:\n  checked:\n    - part: key\n      source: 1 # note\n')).toEqual([]);
  });

  it('a list item takes its parent key: under "accepted" it is cut, under "tags" it is not', () => {
    const cut = found('accepted:\n  - Paris # capital\n  - Rome\n');
    expect(cut.map(({ code, line, column }) => ({ code, line, column }))).toEqual([
      { code: 'yaml.comment_cuts_text', line: 2, column: 5 },
    ]);
    expect(found('tags:\n  - capitals # note\n')).toEqual([]);
  });

  it('a "#" with no space before it is part of the text', () => {
    expect(found('url: https://example.org/a#b\n')).toEqual([]);
    expect(found('prompt: Item#1 is first\n')).toEqual([]);
  });

  it('a comment on its own line, or before the value, cuts nothing', () => {
    expect(found('prompt: Which ocean is the largest?\n# a note\nexplanation: x\n')).toEqual([]);
    expect(found('accepted:\n  - Paris\n  # a note\n  - Rome\n')).toEqual([]);
    expect(found('prompt: # note\n  The Pacific.\n')).toEqual([]);
  });

  it('a multi-line plain value cut by a comment names the text kept so far', () => {
    expect(found('prompt: first\n  second # rest\n').map((issue) => issue.message)).toEqual([
      '"#" after a space starts a comment, so this text ends at "first second". Put the whole value in quotes.',
    ]);
  });

  it('every metadata key is a key some schema has: the files, the blocks and the engine', () => {
    const known = schemaKeys([
      questionShapeSchema,
      quizFileSchema,
      collectionFileSchema,
      dailyFileSchema,
      blocksSchema,
      mvpRegistry.questionSchema,
    ]);
    expect(metadataKeys.filter((key) => !known.has(key))).toEqual([]);
    // The test sees keys: a list that names a key no schema has is a list that has drifted.
    expect(known.has('prompt')).toBe(true);
    expect(known.has('maxTypos')).toBe(true);
  });

  it('every string-valued key of every schema is metadata or text, and none is both', () => {
    const schemas = [
      questionShapeSchema,
      quizFileSchema,
      collectionFileSchema,
      dailyFileSchema,
      blocksSchema,
      mvpRegistry.questionSchema,
    ];
    const known = schemaKeys(schemas);
    const strings = stringKeys(schemas);
    // Keys a player reads or that are free text: a comment after one cuts what it says.
    const text = [
      'accept',
      'accepted',
      'alt',
      'description',
      'explanation',
      'latex',
      'notes',
      'prompt',
      'publisher',
      'quote',
      'reject',
      'rejected',
      // The content-blocks code block's `source` is code a player reads; the record's is an integer.
      'source',
      'text',
      'title',
      'toleranceNote',
      'transcript',
      'units',
    ];
    // Keys whose values are objects or lists of objects, never a plain string.
    const structure = ['examples', 'question', 'sources', 'factCheck'];
    expect(
      [...strings].filter((key) => !metadataKeys.includes(key) && !text.includes(key)),
    ).toEqual([]);
    expect(metadataKeys.filter((key) => text.includes(key))).toEqual([]);
    expect([...text, ...structure].filter((key) => !known.has(key))).toEqual([]);
    expect(new Set(metadataKeys).size).toBe(metadataKeys.length);
  });
});

describe('locate under keys YAML reads as numbers or booleans (item 5)', () => {
  it('a number or boolean key is located at its own place, not 1:1', () => {
    const reading = readYaml('id: a\n1: one\ntrue: yes\nnested:\n  2: deep\n');
    expect(reading.locate(['1'])).toEqual({ line: 2, column: 4 });
    expect(reading.locate(['true'])).toEqual({ line: 3, column: 7 });
    expect(reading.locate(['nested', '2'])).toEqual({ line: 5, column: 6 });
  });

  it('a null key (null:, ~:) is read as "" and located at its own place, not 1:1 (item 4)', () => {
    for (const key of ['null', '~', 'NULL']) {
      const reading = readYaml(`id: a\n${key}: one\n`);
      expect(reading.issues).toEqual([]);
      expect(reading.value).toEqual({ id: 'a', '': 'one' });
      expect(reading.locate([''])).toEqual({ line: 2, column: key.length + 3 });
    }
  });

  it('a key that is a list or a mapping is yaml.collection_key at the key, and the file is not read (item 4)', () => {
    const cases: [string, number, number][] = [
      ['id: a\n[a, b]: two\n', 2, 1],
      ['id: a\n{x: 1}: four\n', 2, 1],
      ['id: a\nnested:\n  ? [a, b]\n  : two\n', 3, 5],
    ];
    for (const [text, line, column] of cases) {
      const reading = readYaml(text);
      expect(reading.value, text).toBeUndefined();
      expect(reading.issues, text).toEqual([
        {
          code: 'yaml.collection_key',
          severity: 'error',
          path: [],
          message:
            'This key is a list or a mapping, and every key in a content file is a field name. Write the key as plain text.',
          rules: [],
          line,
          column,
        },
      ]);
    }
  });
});

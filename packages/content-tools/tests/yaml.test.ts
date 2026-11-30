import { describe, expect, it } from 'vitest';
import { readYaml } from '../src/index.ts';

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

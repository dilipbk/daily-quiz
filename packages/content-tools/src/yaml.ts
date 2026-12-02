import {
  LineCounter,
  isAlias,
  isMap,
  isNode,
  isPair,
  isScalar,
  isSeq,
  parseDocument,
  visit,
} from 'yaml';
import type { Node } from 'yaml';
import type { Issue, IssueCode } from './issues.ts';
import { metadataKeys } from './policy.ts';

export interface Place {
  line: number;
  column: number;
}

export interface YamlReading {
  /** The parsed data; `undefined` when the file is empty or has any issue. */
  value: unknown;
  /** Every issue is an error, and already carries `line` and `column`. */
  issues: Issue[];
  /** The place of a path, or of its nearest ancestor that exists in the text. Never undefined. */
  locate(path: Issue['path']): Place;
}

/** The key a value sits under: a list item takes its parent's. Undefined for a bare value. */
const keyOf = (ancestors: readonly unknown[]): string | undefined => {
  for (let at = ancestors.length - 1; at >= 0; at -= 1) {
    const ancestor = ancestors[at];
    if (isPair(ancestor)) return isScalar(ancestor.key) ? String(ancestor.key.value) : undefined;
  }
  return undefined;
};

const top: Place = { line: 1, column: 1 };

/**
 * A scalar key as the value read from the file names it: `1:` is "1", `true:` is "true" and a null
 * key (`null:`, `~:`) is "", as the `yaml` package writes them. Undefined for any other key.
 */
const keyName = (key: unknown): string | undefined => {
  if (!isScalar(key)) return undefined;
  const { value } = key;
  if (value === null) return '';
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : undefined;
};

/** The parser's error as an issue code, with a message of our own where the parser's is unclear. */
const parserIssue = (code: string): { code: IssueCode; message?: string } => {
  if (code === 'DUPLICATE_KEY') {
    return {
      code: 'yaml.duplicate_key',
      message: 'This key appears twice in the same mapping. Keep one.',
    };
  }
  if (code === 'MULTIPLE_DOCS') {
    return {
      code: 'yaml.multiple_documents',
      message: 'This file holds more than one YAML document. Keep one item per file.',
    };
  }
  return { code: 'yaml.syntax' };
};

/** The tail the parser adds to its sentence; the issue carries the line and column itself. */
const PARSER_PLACE = /\s+at line \d+, column \d+:?$/u;

/**
 * The parser's sentence alone: `prettyErrors` appends a source excerpt on later lines and the
 * place on the first, and both go. It ends with a full stop.
 */
const parserSentence = (message: string): string => {
  const sentence = (message.split('\n')[0] ?? message).trim().replace(PARSER_PLACE, '');
  return /[.!?]$/u.test(sentence) ? sentence : `${sentence}.`;
};

/** The reading of a file that was not read: one issue, no value, every place at the top. */
export const refusedReading = (issue: Issue): YamlReading => ({
  value: undefined,
  issues: [issue],
  locate: () => top,
});

/**
 * Reads one YAML 1.2 document with the core schema (no implicit dates, no merge keys) and refuses
 * anchors, aliases, explicit tags and keys that are lists or mappings, so what comes back is plain
 * data and nothing is written to the process's stderr.
 */
export const readYaml = (text: string): YamlReading => {
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, {
    version: '1.2',
    schema: 'core',
    uniqueKeys: true,
    strict: true,
    merge: false,
    prettyErrors: true,
    lineCounter,
  });

  const placeAt = (offset: number): Place => {
    const { line, col } = lineCounter.linePos(offset);
    return { line, column: col };
  };

  // A step into a mapping matches a key as the value read from the file names it, so `1:` and
  // `true:` (which the core schema reads as a number and a boolean) are found by the paths "1" and
  // "true", and `null:` or `~:` by "" (the PM's second review, item 4). A key that is a list or a
  // mapping is refused below. Each mapping is indexed once: a file of thousands of keys, each with
  // an issue, stays linear.
  const indexes = new WeakMap<object, Map<string, unknown>>();
  const child = (node: Node, step: string | number): unknown => {
    if (isMap(node)) {
      let index = indexes.get(node);
      if (index === undefined) {
        index = new Map<string, unknown>();
        for (const item of node.items) {
          const written = keyName(item.key);
          if (written !== undefined && !index.has(written)) index.set(written, item.value);
        }
        indexes.set(node, index);
      }
      return index.get(String(step));
    }
    if (isSeq(node) && typeof step === 'number') return node.items[step];
    return undefined;
  };

  const locate = (path: Issue['path']): Place => {
    let found: Node | undefined;
    let node: unknown = doc.contents;
    for (const step of path) {
      node = isNode(node) ? child(node, step) : undefined;
      if (!isNode(node) || !node.range) break;
      found = node;
    }
    return found?.range ? placeAt(found.range[0]) : top;
  };

  const issue = (code: IssueCode, message: string, place: Place): Issue => ({
    code,
    severity: 'error',
    path: [],
    message,
    rules: [],
    line: place.line,
    column: place.column,
  });

  const issues: Issue[] = [];

  for (const problem of [...doc.errors, ...doc.warnings]) {
    const first = problem.linePos?.[0];
    const place = first ? { line: first.line, column: first.col } : top;
    const { code, message } = parserIssue(problem.code);
    issues.push(issue(code, message ?? parserSentence(problem.message), place));
  }

  /**
   * The text a plain value keeps when a comment on its own line cuts it short, else undefined.
   * Quoted and block scalars hold a "#" safely; a metadata key's value is not prose.
   */
  const keptBeforeComment = (node: Node, ancestors: readonly unknown[]): string | undefined => {
    if (!isScalar(node) || node.type !== 'PLAIN' || typeof node.value !== 'string')
      return undefined;
    if (!node.comment || !node.range) return undefined;
    // The comment is this value's own when it starts on the line the value ends on.
    if (!/^[ \t]+#/u.test(text.slice(node.range[1], node.range[2]))) return undefined;
    const owner = keyOf(ancestors);
    return owner !== undefined && metadataKeys.includes(owner) ? undefined : node.value;
  };

  visit(doc, (key, node, ancestors) => {
    if (!isNode(node)) return;
    const place = node.range ? placeAt(node.range[0]) : top;
    if (isAlias(node)) {
      issues.push(
        issue(
          'yaml.alias',
          `Aliases (*${node.source}) are not allowed; write the value out.`,
          place,
        ),
      );
      return;
    }
    if (node.anchor !== undefined) {
      issues.push(
        issue(
          'yaml.alias',
          `Anchors (&${node.anchor}) are not allowed; write the value out.`,
          place,
        ),
      );
    }
    if (node.tag !== undefined) {
      issues.push(
        issue(
          'yaml.tag',
          `Explicit tags (${node.tag}) are not allowed; write the plain value.`,
          place,
        ),
      );
    }
    // A key that is a list or a mapping would be read as text the file never holds, and the
    // reader would warn on the process's stderr. No field has such a name, so it is refused here.
    if (key === 'key' && (isMap(node) || isSeq(node))) {
      issues.push(
        issue(
          'yaml.collection_key',
          'This key is a list or a mapping, and every key in a content file is a field name. Write the key as plain text.',
          place,
        ),
      );
    }
    const kept = key === 'key' ? undefined : keptBeforeComment(node, ancestors);
    if (kept !== undefined) {
      issues.push(
        issue(
          'yaml.comment_cuts_text',
          `"#" after a space starts a comment, so this text ends at "${kept}". Put the whole value in quotes.`,
          place,
        ),
      );
    }
  });

  if (issues.length > 0) return { value: undefined, issues, locate };

  if (doc.contents === null) {
    return {
      value: undefined,
      issues: [issue('file.empty', 'The file is empty or has only comments.', top)],
      locate,
    };
  }

  return { value: doc.toJS({ maxAliasCount: 0 }) as unknown, issues, locate };
};

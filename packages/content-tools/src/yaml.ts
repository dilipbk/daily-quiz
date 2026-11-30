import { LineCounter, isAlias, isNode, parseDocument, visit } from 'yaml';
import type { Issue, IssueCode } from './issues.ts';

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

const top: Place = { line: 1, column: 1 };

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

/**
 * Reads one YAML 1.2 document with the core schema (no implicit dates, no merge keys) and refuses
 * anchors, aliases and explicit tags, so what comes back is plain data.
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

  const locate = (path: Issue['path']): Place => {
    for (let length = path.length; length > 0; length -= 1) {
      try {
        const node: unknown = doc.getIn(path.slice(0, length), true);
        if (isNode(node) && node.range) return placeAt(node.range[0]);
      } catch {
        // A path step the document can't take (a key on a scalar): try the parent.
      }
    }
    return top;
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

  visit(doc, (_key, node) => {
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

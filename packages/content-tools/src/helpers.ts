import type { Issue, IssueCode, Severity } from './issues.ts';
import type { Path } from './path.ts';

// Three small helpers every rule file uses, defined once.

/** An issue as the rules raise it: code, severity, the rule IDs it cites, where and what. */
export const issue = (
  code: IssueCode,
  severity: Severity,
  rules: readonly string[],
  path: Path,
  message: string,
): Issue => ({ code, severity, path, message, rules: [...rules] });

/** How a message names a text: in double quotes. */
export const quoted = (text: string): string => `"${text}"`;

/** Order by UTF-16 code units, never by locale. */
export const byCodeUnits = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

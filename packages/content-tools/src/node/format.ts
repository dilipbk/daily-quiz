import type { Issue, Level } from '../index.ts';

// What `content:validate` prints. The format is fixed, so that people and scripts can read it:
//
//   <file>:<line>:<column> <severity> <code> [<rule IDs>] <message> (<path>)
//
// - <file> is the path from the content root, with forward slashes.
// - <severity> is `error`, `pending` or `warning`.
// - [<rule IDs>] joins the issue's rule IDs with ", ", as in [A11Y-10, ADR 0008]. An issue that
//   cites none prints no brackets and no space for them.
// - <message> is the issue's message on one line: a line break in it prints as a space.
// - <path> is the place in the item: fields joined with ".", each index in brackets, as in
//   (question.key.accepted[1]). The whole file prints as (file).
//
// One line per issue, files in path order and each file's issues in place order, as `validateBank`
// sorts them. Then one summary line:
//
//   <n> files: <r> ready, <d> draft, <i> invalid · <e> errors, <p> pending, <w> warnings

/** A file as the command reports it: a bank file, or a stray. */
export interface ReportedFile {
  readonly path: string;
  readonly level: Level;
  readonly issues: readonly Issue[];
}

/** `question.key.accepted[1]`; `file` for the whole item. */
function issuePath(path: Issue['path']): string {
  if (path.length === 0) return 'file';
  return path
    .map((step, index) =>
      typeof step === 'number' ? `[${String(step)}]` : index === 0 ? step : `.${step}`,
    )
    .join('');
}

function issueLine(file: string, issue: Issue): string {
  const place = `${file}:${String(issue.line ?? 1)}:${String(issue.column ?? 1)}`;
  const rules = issue.rules.length > 0 ? ` [${issue.rules.join(', ')}]` : '';
  const message = issue.message.replace(/\r\n|\r|\n/gu, ' ');
  return `${place} ${issue.severity} ${issue.code}${rules} ${message} (${issuePath(issue.path)})`;
}

function summaryLine(files: readonly ReportedFile[]): string {
  const levels = (level: Level) => String(files.filter((file) => file.level === level).length);
  const issues = files.flatMap((file) => file.issues);
  const count = (severity: Issue['severity']) =>
    String(issues.filter((issue) => issue.severity === severity).length);
  return (
    `${String(files.length)} files: ${levels('ready')} ready, ${levels('draft')} draft, ` +
    `${levels('invalid')} invalid · ${count('error')} errors, ${count('pending')} pending, ` +
    `${count('warning')} warnings`
  );
}

/** Every issue line, then the summary. */
export function formatReport(files: readonly ReportedFile[]): string[] {
  return [
    ...files.flatMap((file) => file.issues.map((issue) => issueLine(file.path, issue))),
    summaryLine(files),
  ];
}

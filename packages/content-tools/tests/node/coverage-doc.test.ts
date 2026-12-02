import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Reads ADR 0082's "What the validator does not check", its short form in content/README.md, the
// three rule documents and the issue codes from disk, so it is compiled with Node's types (see
// ./tsconfig.json). The PM asked that every editorial rule the validator does not check be named,
// so a reviewer never assumes it is covered.

const repo = join(import.meta.dirname, '..', '..', '..', '..');
const read = (...path: string[]): string => readFileSync(join(repo, ...path), 'utf8');

const HEADING = 'What the validator does not check';
const RULE_ID = /\b(?:EG|TA|FC|TX)-\d{2}\b/gu;

const adr = read('docs', 'adr', '0082-content-files-and-the-typo-default.md');
const readme = read('content', 'README.md');
const documents = {
  guidelines: read('docs', 'content', 'editorial-guidelines.md'),
  checklist: read('docs', 'content', 'fact-check-checklist.md'),
  taxonomy: read('docs', 'content', 'taxonomy.md'),
};

/** The text under a heading line, up to the next heading of the same or a higher level. */
function under(doc: string, heading: string): string {
  const level = /^#+/u.exec(heading)?.[0].length ?? 0;
  const lines = doc.split('\n');
  const start = lines.indexOf(heading);
  if (start < 0) throw new Error(`no heading "${heading}"`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => new RegExp(`^#{1,${String(level)}} `, 'u').test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}

/** The rule IDs a document defines: the first cell of a table row. */
const definedIn = (doc: string): string[] =>
  [...doc.matchAll(/^\| ((?:EG|TA|FC|TX)-\d{2}) \|/gmu)].map((match) => match[1] ?? '');

/** The cells of each table row in a block that starts with a rule ID. */
const rowsOf = (block: string): string[][] =>
  block
    .split('\n')
    .filter((line) => /^\| (?:EG|TA|FC|TX)-\d{2} \|/u.test(line))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );

const idsIn = (text: string): string[] => [...text.matchAll(RULE_ID)].map((match) => match[0]);

const section = under(adr, `## ${HEADING}`);
const tables = {
  checked: rowsOf(under(section, '### Checked')),
  partly: rowsOf(under(section, '### Partly checked')),
  not: rowsOf(under(section, '### Not checked')),
};
const firstCells = (rows: string[][]): string[] => rows.map((cells) => cells[0] ?? '');

const allDefined = [
  ...definedIn(documents.guidelines),
  ...definedIn(documents.checklist),
  ...definedIn(documents.taxonomy),
];

describe(`ADR 0082, "${HEADING}"`, () => {
  it('names every rule ID of the three documents exactly once, and no other', () => {
    expect(allDefined.length).toBeGreaterThan(100);
    expect(new Set(allDefined).size).toBe(allDefined.length);

    const named = idsIn(section);
    const times = new Map<string, number>();
    for (const id of named) times.set(id, (times.get(id) ?? 0) + 1);
    expect(
      allDefined.filter((id) => !times.has(id)),
      'missing',
    ).toEqual([]);
    expect(
      [...times].filter(([, count]) => count > 1).map(([id]) => id),
      'repeated',
    ).toEqual([]);
    expect(
      named.filter((id) => !allDefined.includes(id)),
      'unknown',
    ).toEqual([]);

    // Each ID is the first cell of a row in one of the three tables, never only in a sentence.
    const rows = [
      ...firstCells(tables.checked),
      ...firstCells(tables.partly),
      ...firstCells(tables.not),
    ];
    expect([...rows].sort()).toEqual([...allDefined].sort());
  });

  it('states the counts the documents and the tables hold', () => {
    const stated =
      /(\d+) EG and TA rules, (\d+) FC checks and (\d+) TX rules, (\d+) in all: (\d+) checked, (\d+) partly checked and (\d+) not checked\. Of the (\d+) not checked, a tool could check (\d+) and part of (\d+) more; the other (\d+) need a person\./u.exec(
        section,
      );
    expect(stated, 'the sentence of counts').not.toBeNull();
    const [egTa, fc, tx, all, checked, partly, not, notAgain, toolYes, toolPart, toolNo] = (
      stated ?? []
    )
      .slice(1)
      .map(Number);

    expect(egTa).toBe(definedIn(documents.guidelines).length);
    expect(fc).toBe(definedIn(documents.checklist).length);
    expect(tx).toBe(definedIn(documents.taxonomy).length);
    expect(all).toBe(allDefined.length);
    expect(notAgain).toBe(not);
    expect([checked, partly, not]).toEqual([
      tables.checked.length,
      tables.partly.length,
      tables.not.length,
    ]);

    const answers = tables.not.map((cells) => cells[1] ?? '');
    expect(answers.filter((answer) => !['Yes', 'In part', 'No'].includes(answer))).toEqual([]);
    expect([toolYes, toolPart, toolNo]).toEqual([
      answers.filter((answer) => answer === 'Yes').length,
      answers.filter((answer) => answer === 'In part').length,
      answers.filter((answer) => answer === 'No').length,
    ]);
  });

  it('names a code for each rule it calls checked, and only codes that exist', () => {
    const issues = read('packages', 'content-tools', 'src', 'issues.ts');
    const blocks = read('packages', 'content-blocks', 'src', 'issue.ts');
    const declared = new Set([
      ...[...issues.matchAll(/\| '([a-z_]+\.[a-z_]+)'/gu)].map((match) => match[1] ?? ''),
      ...[...blocks.matchAll(/\| '([a-z_]+)'/gu)].map((match) => `blocks.${match[1] ?? ''}`),
    ]);
    const families = new Set([...declared].map((code) => code.split('.')[0]));

    // A backticked `family.name` whose family is a code family is a code, and must be one.
    const codesIn = (text: string): string[] =>
      [...text.matchAll(/`([a-z]+)\.([a-z_]+)`/gu)]
        .filter((match) => families.has(match[1]))
        .map((match) => `${match[1] ?? ''}.${match[2] ?? ''}`);
    const named = codesIn(section);
    expect(named.length).toBeGreaterThan(40);
    expect(named.filter((code) => !declared.has(code))).toEqual([]);

    const withoutCode = (rows: string[][]): string[] =>
      rows.filter((cells) => codesIn(cells[1] ?? '').length === 0).map((cells) => cells[0] ?? '');
    expect(withoutCode(tables.checked), 'checked rules with no code').toEqual([]);
    expect(withoutCode(tables.partly), 'partly checked rules with no code').toEqual([]);
  });

  it('proposes a ticket for every rule a tool could check, and P10 lists those it marks', () => {
    // A rule not checked that a tool could check, wholly or in part, names the ticket that would.
    const unproposed = tables.not
      .filter((cells) => cells[1] !== 'No' && !/\bP\d+\b/u.test(cells[2] ?? ''))
      .map((cells) => cells[0]);
    expect(unproposed).toEqual([]);
    const proposedButNo = tables.not
      .filter((cells) => cells[1] === 'No' && /\bP10\b/u.test(cells[2] ?? ''))
      .map((cells) => cells[0]);
    expect(proposedButNo).toEqual([]);

    const marked = [...tables.partly, ...tables.not]
      .filter((cells) => cells.slice(1).some((cell) => /\bP10\b/u.test(cell)))
      .map((cells) => cells[0] ?? '');
    const p10 = adr.split('\n').find((line) => line.startsWith('  - P10: '));
    expect(p10, 'P10 in the proposed tickets').toBeDefined();
    expect(marked.length).toBeGreaterThan(0);
    expect(idsIn(p10 ?? '').sort()).toEqual(marked.sort());
  });

  it('matches the short list in content/README.md', () => {
    const short = under(readme, `## ${HEADING}`);
    const list = (label: string): string[] =>
      idsIn(short.split('\n').find((line) => line.startsWith(`- **${label}:** `)) ?? '');
    expect(list('Checked')).toEqual(firstCells(tables.checked));
    expect(list('Partly checked')).toEqual(firstCells(tables.partly));
    expect(list('Not checked')).toEqual(firstCells(tables.not));
    expect(idsIn(short)).toHaveLength(allDefined.length);
  });
});

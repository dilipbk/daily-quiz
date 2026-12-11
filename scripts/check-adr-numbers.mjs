// G1 (ENG-08, ADR 0101): fails when two ADRs share a number, or an ADR's number has no ticket
// in the register's "Reserved numbers" table (docs/adr/README.md). Run from the repository root:
//   node scripts/check-adr-numbers.mjs
// On success it prints the next unreserved number, so nobody copies "next free" by hand.
import console from 'node:console';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SECTION = '## Reserved numbers';
const ADR_FILE = /^(\d{4})-.+\.md$/;
const ROW = /^\|(.*)\|(.*)\|\s*$/;
const PART = /^(\d{4})(?:\s*[–-]\s*(\d{4})|\s+onward)?$/;

const pad = (n) => String(n).padStart(4, '0');

/** Reads the Reserved numbers table: number -> ticket. Rows it can't read come back as errors. */
export function parseRegister(markdown) {
  const errors = [];
  const reserved = new Map();
  const start = markdown.indexOf(SECTION);
  if (start === -1) {
    return { reserved, errors: [`docs/adr/README.md has no "${SECTION}" section.`] };
  }
  const rest = markdown.slice(start + SECTION.length);
  const end = rest.search(/^## /m);
  const lines = (end === -1 ? rest : rest.slice(0, end)).split('\n');

  for (const line of lines) {
    const row = ROW.exec(line.trim());
    if (!row) continue;
    const numbers = row[1].trim();
    const ticket = row[2].trim();
    if (numbers === 'Numbers' || /^-+$/.test(numbers)) continue; // header and divider
    if (/^not assigned/i.test(ticket)) continue;
    for (const raw of numbers.split(',')) {
      const part = raw.trim();
      const match = PART.exec(part);
      if (!match) {
        errors.push(`Register row "${line.trim()}": can't read "${part}" as a number or a range.`);
        continue;
      }
      if (/onward$/.test(part)) {
        errors.push(`Register row "${line.trim()}": an "onward" row with a ticket has no end.`);
        continue;
      }
      const from = Number.parseInt(match[1], 10);
      const to = match[2] ? Number.parseInt(match[2], 10) : from;
      for (let n = from; n <= to; n++) reserved.set(n, ticket);
    }
  }
  return { reserved, errors };
}

/** Checks ADR file names against the register. */
export function checkAdrNumbers({ files, register }) {
  const { reserved, errors } = parseRegister(register);
  const byNumber = new Map();
  for (const file of [...files].sort()) {
    const match = ADR_FILE.exec(file);
    if (!match || match[1] === '0000') continue;
    const n = Number.parseInt(match[1], 10);
    byNumber.set(n, [...(byNumber.get(n) ?? []), file]);
    if (!reserved.has(n)) {
      errors.push(
        `${file}: number ${match[1]} has no ticket in the register (docs/adr/README.md). Ask the PM for one.`,
      );
    }
  }
  for (const [n, names] of byNumber) {
    if (names.length > 1) {
      errors.push(
        `ADR ${pad(n)} is used twice: ${names.join(', ')}. The branch that merges second renumbers.`,
      );
    }
  }
  const count = [...byNumber.values()].reduce((sum, names) => sum + names.length, 0);
  const next = pad(Math.max(0, ...byNumber.keys(), ...reserved.keys()) + 1);
  return { errors, count, next };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = join('docs', 'adr');
  const { errors, count, next } = checkAdrNumbers({
    files: readdirSync(dir),
    register: readFileSync(join(dir, 'README.md'), 'utf8'),
  });
  if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(
    `ADR numbers: ${count} files, no duplicates, all reserved. Next unreserved: ${next}.`,
  );
}

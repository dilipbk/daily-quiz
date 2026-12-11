// G1 (ENG-08, ADR 0101): the ADR-number check. Run with `node --test scripts/tests/`.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkAdrNumbers, parseRegister } from '../check-adr-numbers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = join(root, 'scripts', 'check-adr-numbers.mjs');

function register(rows, extra = '') {
  return [
    '# Architecture decision records',
    '',
    '## Reserved numbers',
    '',
    'Some prose.',
    '',
    '| Numbers | Ticket |',
    '|---|---|',
    ...rows,
    '',
    extra,
  ].join('\n');
}

describe('parseRegister', () => {
  test('reads single numbers, lists, en-dash and hyphen ranges', () => {
    const { reserved, errors } = parseRegister(
      register([
        '| 0001–0002 | FND-01 |',
        '| 0006, 0007, 0009-0011 | FND-05 (0006 is in use) |',
        '| 0008 | ENG-01 |',
      ]),
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(
      [...reserved.keys()].sort((a, b) => a - b),
      [1, 2, 6, 7, 8, 9, 10, 11],
    );
    assert.equal(reserved.get(10), 'FND-05 (0006 is in use)');
  });

  test('skips "not assigned" rows, including an "onward" row', () => {
    const { reserved, errors } = parseRegister(
      register([
        '| 0001 | FND-01 |',
        '| 0002–0005 | not assigned |',
        '| 0006 onward | not assigned; 0006 is the next free number |',
      ]),
    );
    assert.deepEqual(errors, []);
    assert.deepEqual([...reserved.keys()], [1]);
  });

  test('a row it cannot read is an error, so the register cannot fall out of the check', () => {
    const { errors } = parseRegister(register(['| 0001 | FND-01 |', '| twelve | ENG-09 |']));
    assert.equal(errors.length, 1);
    assert.match(errors[0], /twelve/);
  });

  test('an assigned "onward" row is an error: it has no end', () => {
    const { errors } = parseRegister(register(['| 0100 onward | ENG-08 |']));
    assert.equal(errors.length, 1);
    assert.match(errors[0], /onward/);
  });

  test('reads only the Reserved numbers table, not the per-ticket indexes after it', () => {
    const { reserved } = parseRegister(
      register(
        ['| 0001 | FND-01 |'],
        '## The API skeleton (BE-01)\n\n| ADR | Decision |\n|---|---|\n| 0085 | Routes |\n',
      ),
    );
    assert.deepEqual([...reserved.keys()], [1]);
  });

  test('a register without the section is an error', () => {
    const { errors } = parseRegister('# ADRs\n\nNo table here.\n');
    assert.equal(errors.length, 1);
    assert.match(errors[0], /Reserved numbers/);
  });
});

describe('checkAdrNumbers', () => {
  const reg = register(['| 0001–0003 | FND-01 |', '| 0004 onward | not assigned |']);

  test('passes on unique, reserved numbers and names the next unreserved one', () => {
    const result = checkAdrNumbers({
      files: ['0000-template.md', 'README.md', '0001-a.md', '0002-b.md'],
      register: reg,
    });
    assert.deepEqual(result.errors, []);
    assert.equal(result.count, 2);
    assert.equal(result.next, '0004');
  });

  test('fails when two files share a number, naming both', () => {
    const { errors } = checkAdrNumbers({ files: ['0002-b.md', '0002-c.md'], register: reg });
    assert.equal(errors.length, 1);
    assert.match(errors[0], /ADR 0002 is used twice: 0002-b\.md, 0002-c\.md/);
  });

  test('fails when a number has no ticket in the register, naming the file and the PM', () => {
    const { errors } = checkAdrNumbers({ files: ['0001-a.md', '0004-d.md'], register: reg });
    assert.equal(errors.length, 1);
    assert.match(errors[0], /0004-d\.md/);
    assert.match(errors[0], /PM/);
  });

  test('ignores files that are not numbered ADRs', () => {
    const { errors, count } = checkAdrNumbers({
      files: ['0000-template.md', 'README.md', 'notes.txt', '12-short.md'],
      register: reg,
    });
    assert.deepEqual(errors, []);
    assert.equal(count, 0);
  });

  test('passes on an empty folder', () => {
    const { errors, next } = checkAdrNumbers({ files: [], register: reg });
    assert.deepEqual(errors, []);
    assert.equal(next, '0004');
  });
});

describe('the command', () => {
  function seededCopy() {
    const dir = mkdtempSync(join(tmpdir(), 'adr-check-'));
    cpSync(join(root, 'docs', 'adr'), join(dir, 'docs', 'adr'), { recursive: true });
    return dir;
  }

  test('exits 1 on a seeded duplicate and on a seeded unreserved number', () => {
    const dir = seededCopy();
    writeFileSync(join(dir, 'docs', 'adr', '0001-a-second-0001.md'), '# 0001. Seeded duplicate\n');
    writeFileSync(join(dir, 'docs', 'adr', '0999-unreserved.md'), '# 0999. Seeded unreserved\n');
    const run = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /ADR 0001 is used twice/);
    assert.match(run.stderr, /0999-unreserved\.md: number 0999 has no ticket/);
  });

  test('exits 0 on a copy of the folder that obeys the register', () => {
    const dir = seededCopy();
    // Every file's number reserved: the register may lag the reservations on a ticket branch (D2).
    const files = execFileSync('ls', [join(dir, 'docs', 'adr')], { encoding: 'utf8' }).split('\n');
    const numbers = files
      .filter((f) => /^\d{4}-/.test(f) && !f.startsWith('0000-'))
      .map((f) => f.slice(0, 4));
    writeFileSync(
      join(dir, 'docs', 'adr', 'README.md'),
      register(numbers.map((n) => `| ${n} | TEST |`)),
    );
    const run = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.stderr, '');
    assert.equal(run.status, 0);
    assert.match(run.stdout, /no duplicates, all reserved\. Next unreserved: \d{4}\./);
  });
});

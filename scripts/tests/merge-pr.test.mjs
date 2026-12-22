// G2 (ENG-08, ADR 0101): scripts/merge-pr.sh, the PM's merge command.
// Each test runs the real script against a fake `gh` (fixtures/gh) that answers from JSON
// and logs every call, so a refusal is proven by the absence of a `pr merge` call.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, '..', 'merge-pr.sh');
const fakeBin = join(here, 'fixtures');

const SHA = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const MAIN = 'e'.repeat(40);
const MERGE = 'c'.repeat(40);
const ACTIONS = { id: 15368, slug: 'github-actions' };

const run = (name, conclusion = 'success', extra = {}) => ({
  name,
  status: conclusion === null ? 'in_progress' : 'completed',
  conclusion,
  head_sha: SHA,
  app: ACTIONS,
  ...extra,
});

function good() {
  return {
    pr: {
      number: 42,
      state: 'OPEN',
      isDraft: false,
      baseRefName: 'main',
      headRefOid: SHA,
      mergeable: 'MERGEABLE',
      url: 'https://github.com/o/r/pull/42',
    },
    compare: { status: 'ahead', ahead_by: 3, behind_by: 0, base_commit: { sha: MAIN } },
    checks: {
      total_count: 4,
      check_runs: [run('verify'), run('api-smoke'), run('adr-numbers'), run('guard-tests')],
    },
    status: { state: 'pending', total_count: 0, statuses: [] },
    merged: { state: 'MERGED', mergeCommit: { oid: MERGE } },
    mergecommit: { sha: MERGE, parents: [{ sha: MAIN }, { sha: SHA }] },
  };
}

function mergePr(args, answers = good(), failures = []) {
  const dir = mkdtempSync(join(tmpdir(), 'merge-pr-'));
  for (const [name, body] of Object.entries(answers)) {
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(body));
  }
  for (const name of failures) writeFileSync(join(dir, `fail-${name}`), '');
  const result = spawnSync('bash', [script, ...args], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${fakeBin}:${process.env.PATH}`, FAKE_GH_DIR: dir },
  });
  const log = join(dir, 'calls.log');
  const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [];
  return { ...result, calls, merges: calls.filter((c) => c.startsWith('pr merge')) };
}

function refuses(result, reason) {
  assert.notEqual(result.status, 0, `expected a refusal, got exit 0\n${result.stdout}`);
  assert.match(result.stderr, reason);
  assert.deepEqual(result.merges, [], 'a refusal must never call gh pr merge');
}

function warns(result, reason) {
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /WARNING: the checks on aaaaaaaaaaaa are not all green/);
  assert.match(result.stderr, reason);
  assert.doesNotMatch(result.stdout, /Checks green/);
  assert.equal(result.merges.length, 1);
}

describe('merge-pr.sh merges', () => {
  test('an open, up-to-date, green pull request at the reviewed head, with exactly one call', () => {
    const result = mergePr(['42', SHA]);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.merges, [`pr merge 42 --merge --match-head-commit ${SHA}`]);
    assert.match(result.stdout, /Merged pull request 42 as cccccccccccc onto main at eeeeeeeeeeee/);
  });

  test('a successful commit status does not block', () => {
    const answers = good();
    answers.status = {
      state: 'success',
      total_count: 1,
      statuses: [{ context: 'ci/external', state: 'success' }],
    };
    assert.equal(mergePr(['42', SHA], answers).status, 0);
  });

  test('skipped and neutral checks do not warn', () => {
    const answers = good();
    answers.checks.check_runs.push(run('optional', 'skipped'), run('info', 'neutral'));
    const result = mergePr(['42', SHA], answers);
    assert.equal(result.status, 0);
    assert.doesNotMatch(result.stderr, /WARNING/);
  });

  test('--dry-run says it would merge and does not', () => {
    const result = mergePr(['42', SHA, '--dry-run']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Dry run: would run: gh pr merge 42 --merge/);
    assert.deepEqual(result.merges, []);
  });
});

describe('merge-pr.sh warns and still merges (ADR 0135)', () => {
  for (const name of ['verify', 'api-smoke', 'adr-numbers']) {
    test(`an expected check, ${name}, that never ran on this head`, () => {
      const answers = good();
      answers.checks.check_runs = answers.checks.check_runs.filter((r) => r.name !== name);
      warns(mergePr(['42', SHA], answers), new RegExp(`${name}: never ran on aaaaaaaaaaaa`));
    });

    test(`an expected check, ${name}, that failed`, () => {
      const answers = good();
      answers.checks.check_runs = answers.checks.check_runs.map((r) =>
        r.name === name ? run(name, 'failure') : r,
      );
      warns(mergePr(['42', SHA], answers), new RegExp(`${name}: concluded failure`));
    });
  }

  test('an expected check still running', () => {
    const answers = good();
    answers.checks.check_runs = answers.checks.check_runs.map((r) =>
      r.name === 'verify' ? run('verify', null) : r,
    );
    warns(mergePr(['42', SHA], answers), /verify: still in_progress/);
  });

  test('an expected check named the same but posted by another app', () => {
    const answers = good();
    answers.checks.check_runs = answers.checks.check_runs.map((r) =>
      r.name === 'verify' ? run('verify', 'success', { app: { id: 1, slug: 'someone-else' } }) : r,
    );
    warns(mergePr(['42', SHA], answers), /verify: never ran on aaaaaaaaaaaa/);
  });

  for (const conclusion of ['failure', 'cancelled', 'timed_out', 'action_required']) {
    test(`any other check that concluded ${conclusion}`, () => {
      const answers = good();
      answers.checks.check_runs.push(run('lint-extra', conclusion));
      warns(mergePr(['42', SHA], answers), new RegExp(`lint-extra: concluded ${conclusion}`));
    });
  }

  test('any other check still running', () => {
    const answers = good();
    answers.checks.check_runs.push(run('slow-one', null));
    warns(mergePr(['42', SHA], answers), /slow-one: still in_progress/);
  });

  test('a head with more check runs than one page holds', () => {
    const answers = good();
    answers.checks.total_count = 101;
    warns(mergePr(['42', SHA], answers), /101 check runs.*only 4 read/);
  });

  test('an expected check that passed, beside a failing run of the same name from another app', () => {
    const answers = good();
    answers.checks.check_runs.push(
      run('verify', 'failure', { app: { id: 1, slug: 'someone-else' } }),
    );
    warns(mergePr(['42', SHA], answers), /verify \(someone-else\): concluded failure/);
  });

  for (const state of ['failure', 'error', 'pending']) {
    test(`a commit status that is ${state}`, () => {
      const answers = good();
      answers.status = {
        state,
        total_count: 1,
        statuses: [{ context: 'ci/external', state }],
      };
      warns(mergePr(['42', SHA], answers), new RegExp(`ci/external \\(status\\): ${state}`));
    });
  }
});

describe('merge-pr.sh refuses', () => {
  test('missing arguments', () => refuses(mergePr([]), /Usage/));
  test('a pull request that is not a number', () => refuses(mergePr(['#42', SHA]), /Usage/));
  test('an unknown third argument', () => refuses(mergePr(['42', SHA, '--admin']), /Usage/));
  test('a short SHA, pointing at git rev-parse', () =>
    refuses(mergePr(['42', SHA.slice(0, 8)]), /full 40-character.*git rev-parse/));
  test('an upper-case SHA', () => refuses(mergePr(['42', SHA.toUpperCase()]), /full 40-character/));

  for (const [state, text] of [
    ['MERGED', /MERGED, not open/],
    ['CLOSED', /CLOSED, not open/],
  ]) {
    test(`a pull request that is ${state}`, () => {
      const answers = good();
      answers.pr.state = state;
      refuses(mergePr(['42', SHA], answers), text);
    });
  }

  test('a draft', () => {
    const answers = good();
    answers.pr.isDraft = true;
    refuses(mergePr(['42', SHA], answers), /draft/);
  });

  test('a base other than main', () => {
    const answers = good();
    answers.pr.baseRefName = 'release';
    refuses(mergePr(['42', SHA], answers), /targets release, not main/);
  });

  test('a head that moved after review', () => {
    const answers = good();
    answers.pr.headRefOid = OTHER;
    refuses(mergePr(['42', SHA], answers), /head is bbbbbbbbbbbb, not the reviewed aaaaaaaaaaaa/);
  });

  test('a conflict with main', () => {
    const answers = good();
    answers.pr.mergeable = 'CONFLICTING';
    refuses(mergePr(['42', SHA], answers), /conflicts with main/);
  });

  test('a mergeability GitHub has not worked out yet', () => {
    const answers = good();
    answers.pr.mergeable = 'UNKNOWN';
    refuses(mergePr(['42', SHA], answers), /mergeable is UNKNOWN/);
  });

  test('a branch behind main', () => {
    const answers = good();
    answers.compare = { status: 'diverged', ahead_by: 3, behind_by: 2, base_commit: { sha: MAIN } };
    refuses(mergePr(['42', SHA], answers), /2 commits behind main.*gh pr update-branch 42/);
  });

  for (const answer of ['pr', 'compare', 'checks', 'status']) {
    test(`when gh fails to read ${answer}`, () => {
      const result = mergePr(['42', SHA], good(), [answer]);
      assert.notEqual(result.status, 0);
      assert.deepEqual(result.merges, []);
    });
  }

  test('to stay quiet when main moved between the check and the merge', () => {
    const answers = good();
    answers.mergecommit.parents[0].sha = OTHER;
    const result = mergePr(['42', SHA], answers);
    assert.equal(result.status, 3, result.stderr);
    assert.equal(result.merges.length, 1);
    assert.match(result.stderr, /WARNING.*first parent bbbbbbbbbbbb.*not eeeeeeeeeeee/s);
  });

  test('to die silently when GitHub reports no merge commit after the merge', () => {
    const answers = good();
    answers.merged.mergeCommit = null;
    const result = mergePr(['42', SHA], answers);
    assert.equal(result.status, 3);
    assert.equal(result.merges.length, 1);
    assert.match(
      result.stderr,
      /WARNING: pull request 42 is merged, but GitHub reported no merge commit/,
    );
  });

  test('to die silently when reading the merge commit fails', () => {
    const result = mergePr(['42', SHA], good(), ['mergecommit']);
    assert.equal(result.status, 3);
    assert.equal(result.merges.length, 1);
    assert.match(
      result.stderr,
      /WARNING: pull request 42 is merged as cccccccccccc, but its parents couldn't be read/,
    );
  });

  test('to report success when GitHub refuses the merge', () => {
    const result = mergePr(['42', SHA], good(), ['merge']);
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stdout, /Merged pull request/);
  });
});

test('the script never bypasses protection or merges another way', () => {
  const text = readFileSync(script, 'utf8');
  for (const flag of ['--admin', '--auto', '--squash', '--rebase', '--delete-branch']) {
    assert.ok(!text.includes(flag), `merge-pr.sh must not contain ${flag}`);
  }
});

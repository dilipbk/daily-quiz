// G3 (ENG-08, ADR 0101): the PreToolUse hook that stops a git write from a shell that drifted
// out of the session's checkout. Each test builds a throwaway repository with a worktree under
// .claude/worktrees/, as in this repository, and feeds the hook the JSON Claude Code sends.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const hook = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '.claude',
  'hooks',
  'git-in-own-worktree.sh',
);

let root, worktree, outside;

before(() => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'drift-')));
  root = join(base, 'repo');
  worktree = join(root, '.claude', 'worktrees', 'wt');
  outside = join(base, 'notes');
  mkdirSync(join(root, 'src'), { recursive: true });
  mkdirSync(outside);
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init');
  git('worktree', 'add', '-q', '-b', 'wt', worktree);
  mkdirSync(join(worktree, 'docs'));
});

function hookRun({ home, cwd, command, env = {} }) {
  const input = JSON.stringify({
    session_id: 'test',
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command },
    cwd,
  });
  return spawnSync('bash', [hook], {
    input,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: home, ...env },
  });
}

const allows = (args) => {
  const result = hookRun(args);
  assert.equal(result.status, 0, result.stderr);
};
const blocks = (args) => {
  const result = hookRun(args);
  assert.equal(result.status, 2, `expected a block for: ${args.command}`);
  assert.match(result.stderr, /Blocked/);
  return result;
};

describe('a session in a worktree', () => {
  const home = () => worktree;

  test('may write from its own worktree', () =>
    allows({ home: home(), cwd: worktree, command: 'git commit -m x' }));
  test('may write from a folder inside its worktree', () =>
    allows({ home: home(), cwd: join(worktree, 'docs'), command: 'git push origin HEAD' }));
  test('may write elsewhere when the command names its folder with cd', () =>
    allows({ home: home(), cwd: root, command: `cd ${worktree} && git commit -m x` }));
  test('may write elsewhere when the command names its folder with cd ~', () =>
    allows({ home: home(), cwd: root, command: 'cd ~/projects/x && git push' }));
  test('may write elsewhere with git -C', () =>
    allows({ home: home(), cwd: root, command: `git -C ${worktree} commit -m x` }));
  test('may read from anywhere', () => {
    for (const command of ['git status', 'git log --oneline -3', 'git diff', 'git fetch -q origin'])
      allows({ home: home(), cwd: root, command });
  });
  test('may run anything that is not git from anywhere', () =>
    allows({ home: home(), cwd: outside, command: 'pnpm verify && ls' }));

  test('is blocked from writing in the root checkout, and told how to fix it', () => {
    const result = blocks({ home: home(), cwd: root, command: 'git commit -m x' });
    assert.ok(result.stderr.includes(`cd "${worktree}" &&`), result.stderr);
    assert.ok(result.stderr.includes(`'${root}'`), result.stderr);
  });
  test('is blocked from a folder inside the root checkout', () =>
    blocks({ home: home(), cwd: join(root, 'src'), command: 'git checkout -b other' }));
  test('is blocked from a folder outside any repository', () =>
    blocks({ home: home(), cwd: outside, command: 'git commit -m x' }));
  test('is blocked when the write comes later in the command', () =>
    blocks({ home: home(), cwd: root, command: 'ls && git push' }));
  test('is blocked from merging a pull request from the wrong checkout', () =>
    blocks({ home: home(), cwd: root, command: 'gh pr merge 5 --merge' }));
  test('is blocked for every git write the hook names', () => {
    for (const verb of [
      'commit',
      'push',
      'pull',
      'merge',
      'rebase',
      'reset',
      'revert',
      'checkout',
      'switch',
      'restore',
      'cherry-pick',
      'am',
      'stash',
      'tag',
      'clean',
    ])
      blocks({ home: home(), cwd: root, command: `git ${verb}` });
  });
});

describe('the PM in the root checkout', () => {
  test('may write in its own checkout', () =>
    allows({ home: root, cwd: root, command: 'git commit -m x' }));
  test('may add a fold-in commit to a ticket worktree with cd', () =>
    allows({ home: root, cwd: root, command: `cd ${worktree} && git commit -m fold-in` }));
  test('may add a fold-in commit with git -C', () =>
    allows({ home: root, cwd: root, command: `git -C ${worktree} push` }));
  test('is blocked when its shell drifted into a worktree', () =>
    blocks({ home: root, cwd: worktree, command: 'git commit -m x' }));
});

test('stands aside when it cannot tell the session home', () =>
  allows({ home: '', cwd: root, command: 'git commit -m x' }));

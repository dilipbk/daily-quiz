// G3 (ENG-08, ADR 0101): the hooks that stop a git write from a shell that drifted out of the
// checkout its session started in. Every run goes through the exact commands in
// .claude/settings.json, in the shape Claude Code produces: CLAUDE_PROJECT_DIR is the ROOT
// checkout for every session, worktree sessions included, and only the stdin's `cwd` follows
// the worktree (code.claude.com/docs/en/worktrees). A session's home is recorded from the
// `cwd` of its FIRST Bash call, never re-recorded. SessionStart isn't used: nobody has shown
// which `cwd` it carries in a desktop worktree session.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const hookFile = join(repo, '.claude', 'hooks', 'git-in-own-worktree.mjs');
const settings = JSON.parse(readFileSync(join(repo, '.claude', 'settings.json'), 'utf8'));
const commandFor = (event) => settings.hooks[event][0].hooks[0].command;

let base, root, wt, other, outside;

before(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), 'drift-')));
  root = join(base, 'repo');
  wt = join(root, '.claude', 'worktrees', 'ticket');
  other = join(root, '.claude', 'worktrees', 'agent-1');
  outside = join(base, 'notes');
  mkdirSync(join(root, 'src'), { recursive: true });
  mkdirSync(outside);
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init');
  git('worktree', 'add', '-q', '-b', 'ticket', wt);
  git('worktree', 'add', '-q', '-b', 'agent-1', other);
  mkdirSync(join(wt, 'docs'));
  // The root checkout carries the hook, as it will once this merges.
  mkdirSync(join(root, '.claude', 'hooks'), { recursive: true });
  copyFileSync(hookFile, join(root, '.claude', 'hooks', 'git-in-own-worktree.mjs'));
  start('pm', root);
  start('ticket', wt);
});

function hook(event, payload, env = { CLAUDE_PROJECT_DIR: root }) {
  const input = JSON.stringify({ hook_event_name: event, transcript_path: '/t.jsonl', ...payload });
  const childEnv = Object.fromEntries(
    Object.entries({ ...process.env, HOME: base, ...env }).filter(([, v]) => v !== undefined),
  );
  return spawnSync('sh', ['-c', commandFor(event)], { input, encoding: 'utf8', env: childEnv });
}

// A session's first Bash call, which records its home.
function start(session_id, cwd) {
  const result = pre(session_id, cwd, 'pwd');
  assert.equal(result.status, 0, result.stderr);
  return result;
}

function pre(session_id, cwd, command, extra = {}) {
  return hook('PreToolUse', {
    session_id,
    cwd,
    tool_name: 'Bash',
    tool_input: { command },
    ...extra,
  });
}

function allows(session, cwd, command, extra) {
  const result = pre(session, cwd, command, extra);
  assert.equal(result.status, 0, `expected to allow: ${command}\n${result.stderr}`);
  assert.equal(result.stderr, '');
}
function blocks(session, cwd, command, extra) {
  const result = pre(session, cwd, command, extra);
  assert.equal(result.status, 2, `expected to block: ${command}\n${result.stderr}`);
  assert.match(result.stderr, /^Blocked:/);
  return result;
}

describe('a ticket session started in its worktree', () => {
  test('may write from its worktree and a folder in it', () => {
    allows('ticket', wt, 'git add -A && git commit -m x');
    allows('ticket', join(wt, 'docs'), 'git push -u origin HEAD');
  });

  test('is blocked from writing in the root checkout, and told to go home, not to the root', () => {
    const result = blocks('ticket', root, 'git add -A && git commit -m x');
    assert.ok(result.stderr.includes(`cd "${wt}" &&`), result.stderr);
    assert.ok(!result.stderr.includes(`cd "${root}"`), result.stderr);
  });

  test('is blocked from a folder in the root checkout, another worktree, and outside any repo', () => {
    blocks('ticket', join(root, 'src'), 'git checkout -b other');
    blocks('ticket', other, 'git commit -m x');
    blocks('ticket', outside, 'git commit -m x');
  });

  test('may write elsewhere when the command names an absolute folder for that call', () => {
    allows('ticket', root, `cd ${wt} && git commit -m x`);
    allows('ticket', root, `cd '${wt}' && git commit -m x`);
    allows('ticket', root, `git -C ${wt} commit -m x`);
    allows('ticket', root, `git -C "${wt}" -c user.name=x commit -m x`);
    allows('ticket', root, `cd .claude/worktrees/ticket && git commit -m x`); // resolves to home
  });

  const bypasses = {
    'env git commit': 'env git commit -m x',
    'a subshell': '(git commit -m x)',
    'after true;': 'true; git commit -m x',
    'in $( )': 'x=$(git commit -m x)',
    'a leading space': ' git commit -m x',
    'in backticks': 'echo `git commit -m x`',
    "bash -c '…'": "bash -c 'git commit -m x'",
    'bash -c "…"': 'bash -c "git commit -m x"',
    'git -c k=v commit': 'git -c user.name=x commit -m x',
    'git --no-pager commit': 'git --no-pager commit -m x',
    'git -C . (relative)': 'git -C . commit -m x',
    '/usr/bin/git': '/usr/bin/git commit -m x',
    '\\git': '\\git commit -m x',
    'git add': 'git add -A',
    'git rm, mv, apply': 'git rm x; git mv a b; git apply p.diff',
    'git worktree remove': 'git worktree remove x',
    'cd - after cd /tmp': 'cd /tmp; cd -; git commit -m x',
    'a -C on another git call': `git -C ${wt} status; git commit -m x`,
    'a cd /abs that comes after the write': 'git commit -m x\ncd /tmp',
    'a cd /abs inside a finished subshell': `(cd ${wt} && git status); git push`,
    'a cd to $VAR': 'cd "$SOMEWHERE" && git commit -m x',
    'a cd joined by ;': `cd "${wt}"; git commit -m x`,
    'a cd on its own line': `cd ${wt}\ngit commit -m x`,
    'a cd joined by ||': `cd ${wt} || git commit -m x`,
    'a cd piped': `cd ${wt} | git commit -m x`,
    'a cd sent to the background': `cd ${wt} & git commit -m x`,
    'a write after the && chain of a cd': `cd ${wt} && git status; git push`,
    "bash -lc '…'": "bash -lc 'git commit -m x'",
    "bash -ec '…'": "bash -ec 'git commit -m x'",
    "sh -xc '…'": "sh -xc 'git commit -m x'",
    "bash -e -c '…'": "bash -e -c 'git commit -m x'",
    'if … then': 'if true; then git commit -m x; fi',
    'xargs git add': 'ls | xargs git add',
    'GIT_DIR relative': 'GIT_DIR=.git git commit -m x',
    'git branch -D': 'git branch -D old',
    'git stash push': 'git stash push -m x',
    'git tag v1': 'git tag v1',
    'gh pr merge': 'gh pr merge 5 --merge',
  };
  for (const [name, command] of Object.entries(bypasses)) {
    test(`is blocked from the root checkout through ${name}`, () =>
      blocks('ticket', root, command));
  }

  const reads = {
    'git stash list': 'git stash list',
    'git tag -l': 'git tag -l',
    'bare git tag': 'git tag',
    'gh pr merge --help': 'gh pr merge --help',
    'git merge-base': 'git merge-base --is-ancestor a b',
    'status, log, fetch': 'git status && git log -1 && git fetch',
    'git branch': 'git branch --show-current',
    'an echo that mentions git commit': 'echo remember to git commit',
    "a grep for 'git push'": "grep -n 'git push' x",
    'a heredoc whose body says git commit':
      "cat <<'EOF' > notes.md\ngit commit -m x\ngit push\nEOF",
    'a quoted message that says git push': 'printf "%s" "then git push"',
    'a comment': 'ls # git commit later',
    'merge-pr.sh': 'scripts/merge-pr.sh 135 aaaa',
    'pnpm verify': 'pnpm verify',
  };
  for (const [name, command] of Object.entries(reads)) {
    test(`may run ${name} from the root checkout`, () => allows('ticket', root, command));
  }
});

describe('the PM, started in the root checkout', () => {
  test('may write in the root checkout, and merge from there', () => {
    allows('pm', root, 'git fetch origin && git pull --ff-only');
    allows('pm', root, 'git commit -m x');
    allows('pm', root, 'scripts/merge-pr.sh 135 01e422a9ec12e6b4125204b9a505ea666122c5c1');
    allows('pm', root, 'gh pr merge 135 --merge --match-head-commit abc');
  });

  test('may add a fold-in commit to a ticket worktree with cd /abs or git -C /abs', () => {
    allows('pm', root, `cd ${wt} && git add -A && git commit -m fold-in && git push`);
    allows('pm', root, `git -C ${wt} commit -m fold-in`);
  });

  test('is blocked when its shell drifted into a worktree', () => {
    blocks('pm', wt, 'git pull --ff-only');
    blocks('pm', wt, 'gh pr merge 135 --merge');
    const result = blocks('pm', wt, 'git add -A && git commit -m x');
    assert.ok(result.stderr.includes(`cd "${root}" &&`), result.stderr);
  });

  test('may name its way back from a worktree', () => {
    allows('pm', wt, `cd ${root} && git pull`);
    allows('pm', wt, `cd '${root}' && git pull`);
    allows('pm', wt, 'cd "$HOME/repo" && git pull');
    allows('pm', wt, 'cd ~/repo && git pull');
    allows('pm', wt, `pushd ${root} && git pull`);
  });

  test('may cd with ; or a new line when either outcome is a place it may write', () => {
    allows('pm', root, `cd ${wt}; git commit -m fold-in`);
    allows('pm', root, `cd ${wt}\ngit commit -m fold-in`);
    allows('pm', root, `cd /nope || git pull`);
  });
});

describe('what the hooks leave alone', () => {
  test('a subagent: Claude Code isolates worktree subagents itself', () =>
    allows('pm', other, 'git add -A && git commit -m x', {
      agent_id: 'agent-1',
      agent_type: 'general-purpose',
    }));

  test('a call without an absolute cwd, which records nothing', () => {
    allows('no-cwd', '', 'git commit -m x');
    allows('no-cwd', 'relative/dir', 'git commit -m x');
    start('no-cwd', wt);
    blocks('no-cwd', root, 'git commit -m x');
  });

  test('a session id that is not a plain id is never used as a path', () => {
    allows('../../evil', wt, 'pwd');
    assert.equal(existsSync(join(root, '.git', 'evil')), false);
    allows('../../evil', root, 'git commit -m x');
  });
});

describe('the recorded home', () => {
  test("is the first Bash call's folder, even when that call is a write", () => {
    allows('first-write', wt, 'git commit -m x');
    blocks('first-write', root, 'git commit -m x');
  });

  test('is never re-recorded, however many calls come from a drifted shell', () => {
    start('drifter', wt);
    for (let i = 0; i < 3; i++) blocks('drifter', root, 'git commit -m x');
    allows('drifter', wt, 'git commit -m x');
  });

  test('ignores SessionStart, whatever cwd it carries', () => {
    const run = spawnSync(
      process.execPath,
      [join(root, '.claude', 'hooks', 'git-in-own-worktree.mjs')],
      {
        input: JSON.stringify({
          hook_event_name: 'SessionStart',
          session_id: 'early',
          cwd: root,
          source: 'startup',
        }),
        encoding: 'utf8',
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      },
    );
    assert.equal(run.status, 0);
    start('early', wt);
    blocks('early', root, 'git commit -m x');
    assert.equal(settings.hooks.SessionStart, undefined);
  });

  test("isn't taken from a subagent's call", () => {
    allows('sub-first', other, 'git commit -m x', {
      agent_id: 'agent-1',
      agent_type: 'general-purpose',
    });
    start('sub-first', wt);
    blocks('sub-first', other, 'git commit -m x');
  });

  test('is "none" for a session whose first call is outside any repository, which is let through', () => {
    start('notes-session', outside);
    allows('notes-session', root, 'git commit -m x');
  });
});

describe('the settings commands fail open', () => {
  for (const event of ['PreToolUse']) {
    test(`${event} with CLAUDE_PROJECT_DIR unset: exit 0, no error`, () => {
      const result = hook(
        event,
        {
          session_id: 'ticket',
          cwd: root,
          source: 'startup',
          tool_input: { command: 'git commit' },
        },
        { CLAUDE_PROJECT_DIR: undefined },
      );
      assert.equal(result.status, 0);
      assert.equal(result.stderr, '');
    });

    test(`${event} with no hook file at CLAUDE_PROJECT_DIR: exit 0, no error`, () => {
      const result = hook(
        event,
        {
          session_id: 'ticket',
          cwd: root,
          source: 'startup',
          tool_input: { command: 'git commit' },
        },
        { CLAUDE_PROJECT_DIR: outside },
      );
      assert.equal(result.status, 0);
      assert.equal(result.stderr, '');
    });
  }
});

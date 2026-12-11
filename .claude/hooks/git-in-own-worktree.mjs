// G3 (ENG-08, ADR 0101): stop a git write from a shell that drifted out of the checkout its
// session started in. A Claude Code PreToolUse hook on Bash (.claude/settings.json):
//
// - A session's home is the git top level of the `cwd` of its FIRST Bash call, recorded once.
//   CLAUDE_PROJECT_DIR can't serve: in a desktop worktree session it names the ROOT checkout,
//   and only the hook input's `cwd` follows the worktree (code.claude.com/docs/en/worktrees).
//   SessionStart isn't used: which `cwd` it carries in a worktree session is unproven.
// - On every Bash call it reads the command, works out each folder a git write may run in, and
//   exits 2 (block) when one of them isn't home. A write whose folder the command names with
//   an absolute path is trusted for that write: `git -C /abs`, or `cd /abs` (or `~/x`) joined
//   to it by `&&`. So the PM can still add fold-in commits to a ticket's worktree. Reads pass.
//
// It stands aside (exit 0) whenever it can't judge: a subagent (Claude Code isolates worktree
// subagents itself), a session with no recorded home, or input it can't read.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, isAbsolute, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/;
const PREFIXES = new Set([
  'command', 'exec', 'nohup', 'time', 'sudo', 'nice', 'builtin',
  'if', 'then', 'else', 'elif', 'do', 'while', 'until', '{', '!',
]);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
const ALWAYS_WRITES = new Set([
  'commit', 'push', 'pull', 'merge', 'rebase', 'reset', 'revert', 'checkout', 'switch',
  'restore', 'cherry-pick', 'am', 'apply', 'add', 'rm', 'mv', 'clean', 'update-ref',
]);
const GIT_OPTIONS_WITH_VALUE = new Set([
  '-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env', '--super-prefix',
]);

// ---------- shell reading ----------

/**
 * Splits a command into words and operators. Quotes are removed; `$(…)` and backticks are
 * collected per word as `subs`, to be read as commands of their own. Heredoc bodies and
 * comments are skipped. Good enough to find git calls, not a full shell parser.
 */
export function tokenize(text) {
  const items = [];
  let word = null;
  const startWord = () => (word ??= { type: 'word', value: '', subs: [] });
  const endWord = () => {
    if (word) items.push(word);
    word = null;
  };
  const op = (value) => {
    endWord();
    items.push({ type: 'op', value });
  };
  const heredocs = [];
  let i = 0;

  const readSubstitution = (open) => {
    // i points just after `$(` or the opening backtick.
    let depth = 1;
    let inner = '';
    while (i < text.length) {
      const c = text[i];
      if (open === '`') {
        if (c === '\\' && i + 1 < text.length) {
          inner += text[i + 1];
          i += 2;
          continue;
        }
        if (c === '`') {
          i++;
          return inner;
        }
      } else {
        if (c === '(') depth++;
        if (c === ')' && --depth === 0) {
          i++;
          return inner;
        }
      }
      inner += c;
      i++;
    }
    return inner;
  };

  while (i < text.length) {
    const c = text[i];
    if (c === '\n') {
      op('\n');
      i++;
      for (const { delimiter, strip } of heredocs.splice(0)) {
        while (i < text.length) {
          const end = text.indexOf('\n', i);
          const line = text.slice(i, end === -1 ? text.length : end);
          i = end === -1 ? text.length : end + 1;
          if ((strip ? line.replace(/^\t+/, '') : line) === delimiter) break;
        }
      }
      continue;
    }
    if (c === ' ' || c === '\t') {
      endWord();
      i++;
      continue;
    }
    if (c === '#' && !word) {
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }
    if (c === '\\') {
      if (text[i + 1] === '\n') {
        i += 2;
        continue;
      }
      startWord().value += text[i + 1] ?? '';
      i += 2;
      continue;
    }
    if (c === "'") {
      const end = text.indexOf("'", i + 1);
      startWord().value += text.slice(i + 1, end === -1 ? text.length : end);
      i = end === -1 ? text.length : end + 1;
      continue;
    }
    if (c === '"') {
      startWord();
      i++;
      while (i < text.length && text[i] !== '"') {
        if (text[i] === '\\' && i + 1 < text.length) {
          word.value += text[i + 1];
          i += 2;
        } else if (text[i] === '$' && text[i + 1] === '(') {
          i += 2;
          word.subs.push(readSubstitution('('));
          word.value += '$(…)';
        } else if (text[i] === '`') {
          i++;
          word.subs.push(readSubstitution('`'));
          word.value += '$(…)';
        } else {
          word.value += text[i++];
        }
      }
      i++;
      continue;
    }
    if (c === '$' && text[i + 1] === '(') {
      i += 2;
      startWord().subs.push(readSubstitution('('));
      word.value += '$(…)';
      continue;
    }
    if (c === '`') {
      i++;
      startWord().subs.push(readSubstitution('`'));
      word.value += '$(…)';
      continue;
    }
    if (c === '<' && text[i + 1] === '<' && text[i + 2] !== '<') {
      endWord();
      i += 2;
      const strip = text[i] === '-';
      if (strip) i++;
      const match = /^[ \t]*(['"]?)([A-Za-z0-9_.-]+)\1/.exec(text.slice(i));
      if (match) {
        heredocs.push({ delimiter: match[2], strip });
        i += match[0].length;
      }
      continue;
    }
    const two = text.slice(i, i + 2);
    if (two === '&&' || two === '||') {
      op(two);
      i += 2;
      continue;
    }
    if (c === ';' || c === '|' || c === '&' || c === '(' || c === ')') {
      op(c);
      i++;
      continue;
    }
    if (c === '>' || c === '<') {
      endWord();
      i++;
      if (text[i] === '>' || text[i] === '&') i++;
      continue;
    }
    startWord().value += c;
    i++;
  }
  endWord();
  return items;
}

const expandHome = (path, home) => {
  if (path === '~') return home;
  if (path.startsWith('~/')) return join(home, path.slice(2));
  for (const prefix of ['$HOME', '${HOME}']) {
    if (path === prefix) return home;
    if (path.startsWith(`${prefix}/`)) return join(home, path.slice(prefix.length + 1));
  }
  return path;
};

/** Where a folder argument points: `{ dir, explicit }`, or `{ dir: null }` when unknowable. */
function place(arg, state, home) {
  const expanded = expandHome(arg, home);
  if (isAbsolute(expanded)) return { dir: expanded, explicit: true };
  if (expanded.includes('$') || expanded.includes('…') || expanded === '-') return { dir: null };
  if (state.dir === null) return { dir: null };
  return { dir: resolve(state.dir, expanded), explicit: state.explicit };
}

function gitWrite(sub, args) {
  if (args.includes('--help') || args.includes('-h')) return false;
  if (ALWAYS_WRITES.has(sub)) return true;
  if (sub === 'stash') return !['list', 'show'].includes(args[0]);
  if (sub === 'tag') return args.length > 0 && !args.some((a) => ['-l', '--list', '-v', '--verify'].includes(a));
  if (sub === 'branch') {
    return args.some((a) => ['-d', '-D', '-m', '-M', '-f', '--delete', '--move', '--force'].includes(a));
  }
  if (sub === 'worktree') {
    return ['add', 'remove', 'move', 'prune', 'lock', 'unlock', 'repair'].includes(args[0]);
  }
  return false;
}

/**
 * Lists the git writes in a command, each with every folder it may run in:
 * `{ text, places: [{ dir, explicit }] }`, where `dir` is null when the command doesn't let
 * us tell. A `cd` decides the folder for certain only for what it joins with `&&`. Joined by
 * `;` or a new line, the next command may run in the old folder or the new one; joined by
 * `||`, `|` or `&`, in the old one. So the walk carries every folder a command may run in
 * (`cands`), and the folders a failed `&&` link falls back to (`fallback`).
 */
export function findWrites(command, cwd, home = homedir()) {
  const writes = [];
  const key = (p) => `${p.dir}\u0000${p.explicit}`;
  const union = (...lists) => [...new Map(lists.flat().map((p) => [key(p), p])).values()];
  const join = (state, op) =>
    [';', '\n', '||', 'end'].includes(op)
      ? { cands: union(state.cands, state.fallback), fallback: [] }
      : state;

  const walk = (text, start) => {
    const stack = [];
    let state = start;
    let words = [];
    const flush = (op) => {
      state = words.length > 0 ? run(words, state, op) : join(state, op);
      words = [];
    };
    for (const item of tokenize(text)) {
      if (item.type === 'word') {
        words.push(item);
        continue;
      }
      flush(item.value);
      if (item.value === '(') stack.push(state);
      if (item.value === ')') state = stack.pop() ?? state;
    }
    flush('end');
  };

  const moveTo = (state, op, news) => {
    if (op === '&&') return { cands: news, fallback: union(state.fallback, state.cands) };
    if (op === '||') return { cands: union(state.cands, state.fallback), fallback: news };
    if (op === '|' || op === '&') return state; // a cd in a pipeline or the background moves nothing here
    return { cands: union(state.cands, news, state.fallback), fallback: [] };
  };

  const run = (items, state, op) => {
    const inner = { cands: state.cands, fallback: [] };
    for (const item of items) for (const sub of item.subs) walk(sub, inner);
    let words = items.map((w) => w.value);
    const env = {};
    // Strip what only wraps a command: keywords, env, assignments, xargs and the like.
    for (;;) {
      const first = words[0];
      if (first === undefined) return join(state, op);
      const assignment = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s.exec(first);
      if (assignment) {
        env[assignment[1]] = assignment[2];
        words = words.slice(1);
      } else if (PREFIXES.has(first)) {
        words = words.slice(1);
      } else if (first === 'env' || first === 'xargs') {
        words = words.slice(1);
        while (words[0]?.startsWith('-')) {
          const flag = words.shift();
          if (['-u', '-I', '-n', '-P', '-L', '-d', '-E', '-s'].includes(flag)) words.shift();
        }
      } else break;
    }
    const name = basename(words[0].replace(/^\\/, ''));
    const args = words.slice(1);

    if (name === 'cd' || name === 'pushd') {
      const target = args.find((a) => !/^-[LPe@]+$/.test(a));
      const news =
        target === undefined
          ? [{ dir: home, explicit: true }]
          : union(state.cands.map((c) => place(target, c, home)));
      return moveTo(state, op, news);
    }
    if (name === 'popd') return moveTo(state, op, [{ dir: null }]);
    if (SHELLS.has(name)) {
      // `-c`, alone or in a cluster such as `-lc` or `-ec`, takes the command string next.
      const at = args.findIndex((a) => /^-[A-Za-z]*c[A-Za-z]*$/.test(a));
      if (at !== -1 && args[at + 1] !== undefined) walk(args[at + 1], inner);
      return join(state, op);
    }
    if (name === 'eval') {
      walk(args.join(' '), inner);
      return join(state, op);
    }
    if (name === 'gh') {
      if (args[0] === 'pr' && args[1] === 'merge' && !args.includes('--help') && !args.includes('-h')) {
        writes.push({ text: words.join(' '), places: state.cands });
      }
      return join(state, op);
    }
    if (name !== 'git') return join(state, op);

    const places = state.cands.map((cand) => {
      let target = cand;
      for (const variable of ['GIT_WORK_TREE', 'GIT_DIR']) {
        if (env[variable] !== undefined) target = place(env[variable], target, home);
      }
      for (let i = 0; i < args.length && args[i].startsWith('-'); i++) {
        const [flag, inline] = args[i].split(/=(.*)/s);
        const value = inline ?? (GIT_OPTIONS_WITH_VALUE.has(flag) ? args[++i] : undefined);
        if (['-C', '--git-dir', '--work-tree'].includes(flag) && value !== undefined) {
          target = place(value, target, home);
        }
      }
      return target;
    });
    let i = 0;
    while (i < args.length && args[i].startsWith('-')) {
      const flag = args[i].split('=')[0];
      if (!args[i].includes('=') && GIT_OPTIONS_WITH_VALUE.has(flag)) i++;
      i++;
    }
    const sub = args[i];
    if (sub !== undefined && gitWrite(sub, args.slice(i + 1))) {
      writes.push({ text: words.join(' '), places: union(places) });
    }
    return join(state, op);
  };

  walk(command, { cands: [{ dir: cwd, explicit: false }], fallback: [] });
  return writes;
}

// ---------- the hook ----------

const topLevel = (dir) => {
  try {
    return execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
};

const store = (anchor) => {
  try {
    const common = execFileSync(
      'git',
      ['-C', anchor, 'rev-parse', '--path-format=absolute', '--git-common-dir'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    return join(common, 'claude-session-homes');
  } catch {
    return null;
  }
};

/**
 * The session's home: recorded from the `cwd` of its first Bash call and never again. The
 * first record wins, even against a parallel call. An empty record means the session began
 * outside any repository, and is let through.
 */
function homeOf(folder, id, cwd) {
  const record = join(folder, id);
  if (!existsSync(record)) {
    mkdirSync(folder, { recursive: true });
    try {
      writeFileSync(record, `${topLevel(cwd) ?? ''}\n`, { flag: 'wx' });
    } catch {
      // Another call recorded it first.
    }
  }
  return readFileSync(record, 'utf8').trim();
}

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return 0;
  }
  const { hook_event_name: event, session_id: id, cwd, agent_id: agent } = input;
  // SessionStart is ignored: nobody has shown which `cwd` it carries in a desktop worktree session.
  if (event !== 'PreToolUse' || agent) return 0;
  const projectDir = process.env.CLAUDE_PROJECT_DIR;
  if (!projectDir || typeof id !== 'string' || !SESSION_ID.test(id) || typeof cwd !== 'string' || !isAbsolute(cwd)) return 0;
  const folder = store(projectDir);
  if (!folder) return 0;
  const home = homeOf(folder, id, cwd);
  const command = input.tool_input?.command;
  if (!home || typeof command !== 'string') return 0;

  for (const write of findWrites(command, cwd)) {
    for (const where of write.places) {
      if (where.explicit) continue;
      const here = where.dir === null ? null : topLevel(where.dir);
      if (here === home) continue;
      const shown = here ?? where.dir;
      process.stderr.write(
        `Blocked: '${write.text}' may run in ${shown ? `'${shown}'` : "a folder this hook can't work out"}, ` +
          `not in this session's checkout '${home}'. Name the folder: start the command with ` +
          `cd "${home}" && (or use git -C <absolute path> for that call).\n`,
      );
      return 2;
    }
  }
  return 0;
}

const invoked = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invoked) process.exit(main());

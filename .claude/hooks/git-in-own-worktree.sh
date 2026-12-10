#!/usr/bin/env bash
# G3 (ENG-08, ADR 0101): a Claude Code PreToolUse hook on Bash. It refuses a git write, or
# `gh pr merge`, when the shell sits outside this session's checkout ($CLAUDE_PROJECT_DIR):
# the Phase 0 sessions drifted between checkouts about 20 times. A command that names its
# folder itself (`cd /abs/path && ...`, `cd ~/... && ...` or `git -C <dir> ...`) is trusted,
# so the PM can still add fold-in commits to a ticket's worktree. Reads always pass.
# Exit 2 blocks the command and shows stderr to Claude; exit 0 lets it run.
set -uo pipefail

input=$(cat)
cmd=$(jq -r '.tool_input.command // ""' <<<"$input")
cwd=$(jq -r '.cwd // ""' <<<"$input")

end='([[:space:];&|)]|$)'
writes="(^|[[:space:];&|(])(git[[:space:]]+(commit|push|pull|merge|rebase|reset|revert|checkout|switch|restore|cherry-pick|am|stash|tag|clean)$end|gh[[:space:]]+pr[[:space:]]+merge$end)"
grep -qE "$writes" <<<"$cmd" || exit 0
grep -qE '^[[:space:]]*cd[[:space:]]+"?(/|~)|(^|[[:space:];&|(])git[[:space:]]+-C[[:space:]]' <<<"$cmd" && exit 0

# Without a project folder the hook can't tell where home is, so it stands aside.
[ -n "${CLAUDE_PROJECT_DIR:-}" ] || exit 0
home=$(git -C "$CLAUDE_PROJECT_DIR" rev-parse --show-toplevel 2>/dev/null) || exit 0
here=$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null)
[ "$here" = "$home" ] && exit 0

echo "Blocked: the shell is in '${here:-$cwd}', not this session's checkout '$home'." \
  "Start the command with: cd \"$home\" && (or use git -C <dir>)." >&2
exit 2

# 0101. Merges are gated by `scripts/merge-pr.sh` while `main` is unprotected

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Amended** | 2026-12-22, ENG-18 (ADR 0135): CI is optional to merge. The script warns about checks instead of refusing; its other refusals stand. |
| **Amended** | 2026-12-23: the repository is public again, and the owner decided that it stays public. Merges still go through the script. |
| **Ticket** | `ENG-08` |
| **Requirements** | Roadmap §7 (Quality: `pnpm verify` green before a report; a pull request covers one ticket); the Phase 0 retro, findings 2 to 5 |

## Context

On 2026-12-11 the repository went private on GitHub Free. Free has no branch protection or rulesets for private repositories: the API answers 403 "Upgrade to GitHub Pro", and `.github/rulesets/main.json` is no longer enforced. So nothing on GitHub's side requires a pull request, a green `verify` or an up-to-date branch before a merge into `main`.

The Phase 0 retro found that merges already went wrong while the ruleset was live. Pull requests 16, 17, 18 and 22 were merged by another session between the PM's reads. Pull request 10's merge failed on a short SHA. ADR numbers collided twice, which only shows on a branch brought up to date with `main`. Session shells drifted between checkouts about 20 times.

Without protection, `mergeStateStatus` never reports `BEHIND`, because that state comes from a rule that requires up-to-date branches. So "up to date" has to be checked separately.

## Decision

Until GitHub protects `main` again, a pull request is merged only with `scripts/merge-pr.sh <pr> <full-sha>`, on the owner's yes.

At the moment of merging, the script reads from GitHub that:

- the pull request is open, not a draft and based on `main`;
- its head is the reviewed full SHA, and it doesn't conflict;
- the compare API says the head is `0` commits behind `main`;
- `verify`, `api-smoke` and `adr-numbers` completed with `success` on that exact head, posted by GitHub Actions;
- no other check failed or is still running.

A required check that never ran counts as a failure. Only then does it run `gh pr merge <pr> --merge --match-head-commit <sha>`. It has no `--admin`, no auto-merge and no flag that skips a check.

Two guards support it, in `.github/workflows/guards.yml`:

- `adr-numbers` fails when two ADRs share a number or a number has no ticket in the register.
- A Claude Code hook (`.claude/hooks/git-in-own-worktree.mjs`) blocks a git write from a shell outside the checkout its session started in, unless the command names its folder with an absolute path (`git -C /abs`, or `cd /abs` joined to the write by `&&`). A session's checkout is recorded, by `session_id`, from the `cwd` of its first Bash call, and never re-recorded. `CLAUDE_PROJECT_DIR` can't serve, because it names the root checkout even in a worktree session. `SessionStart` isn't used, because which `cwd` it carries in a desktop worktree session is unproven.

## Alternatives considered

| Alternative | Why not |
|---|---|
| GitHub Pro (US$4 a month) | Brings back rulesets and protection, so GitHub itself enforces the gate, which is better. It costs money, so it is the owner's call. This ADR is the stopgap until then. |
| Make the repository public again | It went private for a reason that this ticket doesn't reopen. |
| Rely on reviewers' discipline and the PM's merge heredoc | That is what failed in Phase 0. The heredoc was retyped every time, and it was itself the source of the short-SHA failure. |
| A workflow that reverts a merge that broke the rules | It acts after the fact, rewrites `main`'s history with revert commits, and needs a token with write access. |
| Add `adr-numbers` to `pnpm verify` | A ticket branch can't pass it until the PM's fold-in records the branch's numbers, and every report must show `pnpm verify` green. As its own check it is red only in the window the PM owns, and the merge script makes the fold-in a precondition for merging. |

## Consequences

- **The gate is advisory.** Anyone with write access can still merge in the web interface or with `gh pr merge` directly. Only GitHub-side protection closes that. The PM's merge rule names the script as the only route.
- **`main` can move in the moment between the script's last read and GitHub's merge.** `--match-head-commit` pins the head, not the base. The window is seconds, and one PM merges at a time. If two merges ever race, CI on `main` (the push run of `verify`) is where it shows.
- **A ticket's pull request shows `adr-numbers` red until the PM's fold-in** records its ADR numbers in the register. That is expected, and the fold-in turns it green.
- **The hook protects only sessions started from a commit that has it**, since a worktree is cut from `main`. If it blocks deliberate work that doesn't name its folder, the fix is `cd /abs/path && …`, not removing the hook. Revisit it if that keeps happening.
- **What the hook doesn't catch** (known limits, accepted at review on 2026-12-11):
  - Wrappers it doesn't unwrap: `timeout`, `pnpm exec`, `find -exec`, and options of `nice` and `sudo`, such as `nice -n 5 git …`.
  - A script fed to a shell on stdin: `bash <<EOF … EOF`.
  - `cd "$VAR"` blocks the writes after it, because the hook can't tell where it goes. Name the folder.
  - Subagents are let through. Claude Code isolates a subagent that runs in its own worktree, but one without a worktree goes unchecked.
  - A session's home is the folder of its first Bash call. A new session (after `/clear`, or a fork) whose first call comes from a drifted shell records that folder.
  - The records sit in the shared git directory (`.git/claude-session-homes/`) and are never cleaned up; each is one line.
- **The first worktree session started after the merge is the live proof.** The tests feed the hook the input Claude Code's documentation describes, but no live session has run it yet.
- **When GitHub Pro returns protection,** apply `.github/rulesets/main.json` with `api-smoke` and `adr-numbers` added to its required checks beside `verify`, and keep strict up-to-date checks. The script can stay as the PM's single merge command. Mark this ADR superseded by the one that records that change.

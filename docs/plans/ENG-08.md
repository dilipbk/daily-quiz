# ENG-08 Phase 0 retro guards G1–G3: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Ticket:** ENG-08, issue #130 · **Status:** APPROVED by the PM on 2026-12-11, D1 to D7 as written · **Owner:** fullstack engineer · **Size:** M, confirmed. Three small guards in new files, one new workflow and one ADR. No package, schema or contract changes. The merge gate carries process risk, which is why each refusal is tested.

**Goal:** close three mechanical failure modes from the Phase 0 retro (findings 2 to 5) with checks, now that `main` has no server-side protection (repo private on GitHub Free since 2026-12-11):

- G1: two ADRs sharing a number, or an ADR whose number has no ticket in the register, fails CI.
- G2: `scripts/merge-pr.sh` is the only merge route and refuses anything not reviewed, up to date and green.
- G3: a Claude Code hook stops a git write from a shell that has drifted out of the session's checkout.

**Sources:** the Phase 0 retro (`side-session-notes/local_d66ed6d5…/phase-0-retro.md`, findings 2 to 5 and its draft code), roadmap §7 (Quality: test-first, `pnpm verify` green; "a significant decision gets an ADR"), `docs/adr/README.md` (register), `.github/workflows/ci.yml` and `.github/rulesets/main.json` (read only).

**Branch:** `chore/ENG-08-retro-guards`, from `main` at `5320b18`. Pull request body: `Closes #130`.

## Changes during the build

The plan below is as approved. These are the places where what was built differs from it.

1. **The test command is `node --test 'scripts/tests/*.test.mjs'`.** Node 22 and later take a glob pattern; a bare directory is read as a file and fails.
2. **`merge-pr.sh` also refuses a non-required check that is still running**, besides one that failed. It merges only on a finished picture.
3. **G3 takes a session's home from where the session started, not from `CLAUDE_PROJECT_DIR`** (review blocker, 2026-12-11). In a desktop worktree session, `CLAUDE_PROJECT_DIR` names the root checkout; only the hook input's `cwd` follows the worktree (code.claude.com/docs/en/worktrees). The first build assumed otherwise and would have told a drifted ticket session to `cd` into the root. Claude Code's own worktree isolation doesn't cover a desktop worktree session: from this session, `git -C <root checkout>` ran. So the hook records each session's checkout by `session_id`, in `<git common dir>/claude-session-homes/`, and compares each git write against it. The record is taken from the `cwd` of the session's first Bash call, written once (`wx`) and never re-recorded (re-review S1 and S2). The first build used `SessionStart`, but nobody had shown which `cwd` it carries in a desktop worktree session, and a `clear` re-recorded wherever the shell had drifted. Subagents (`agent_id` in the input) never record and are left to Claude Code, which isolates worktree subagents itself. A session whose first call is outside any repository records "none" and is let through.
4. **The scripts import `process` and `console` from `node:`**, because the root ESLint config gives plain JavaScript no Node globals.
5. **G3 is a Node script, `.claude/hooks/git-in-own-worktree.mjs`, in place of the shell draft** (review should-fix 2). It reads the command with quotes, heredocs, comments, subshells, `$( )`, backticks, `bash -c` and `eval`. It finds git by its basename (`/usr/bin/git`, `\git`) past global options (`-c`, `--no-pager`, `-C`). An absolute `git -C` is trusted only for its own call. An absolute `cd` is trusted only for what it joins with `&&`. After `;` or a new line, the next command may run in the old folder or the new one; after `||`, `|` or `&`, in the old one. A write is allowed only if every folder it may run in is (re-review nit). A relative `-C` or `cd` is resolved and checked. `bash -lc`, `-ec` and other flag clusters with `c` are read (re-review S3). Added writes: `add`, `rm`, `mv`, `apply`, `update-ref`, `branch -d/-D/-m/-M/-f`, and `worktree add/remove/move/prune/lock/unlock/repair`. Reads pass: `stash list`, `tag -l`, `--help`, and text that only mentions git. The `settings.json` commands exit 0 silently when `CLAUDE_PROJECT_DIR`, the hook file or `node` is missing.
6. **`merge-pr.sh` reads more before and after the merge** (review should-fixes 3 and 4). It refuses on a non-success commit status, on more check runs than one page holds, and on a failing or running check from another app under a required check's name. After merging it checks that the merge commit's first parent is the `main` it compared against, and exits 3 with a loud warning if `main` moved in between. When GitHub reports no merge commit, or the merge commit can't be read, it says so and exits 3 rather than ending silently (re-review nit).

## Where the retro's drafts need changing

The drafts were tested against `main` while the ruleset was live. Two of them lean on it.

1. **G2 can't trust `mergeStateStatus` for "up to date".** `BEHIND` is reported only when a branch protection or ruleset requires up-to-date branches. With none, a behind branch reads `CLEAN` (or `UNSTABLE`). The script checks it itself: GitHub's compare API, `main...<sha>`, must say `behind_by: 0`.
2. **G2's "all checks SUCCESS" is too loose and too strict at once.** It passes when `verify` never ran (an empty or partial rollup), and the rollup includes the push run on `main`. The script reads the check runs on the exact head and requires each named check, from GitHub Actions (app id 15368, as in `main.json`), completed with `success`.
3. **G2 takes a short SHA in the draft.** The ticket asks for the full one, so a short SHA is refused with the `git rev-parse` hint. That removes the prefix match entirely.
4. **G1's register parse reads every two-column table after "Reserved numbers"**, including the per-ticket "ADR | Decision" indexes, so a number in an index row counts as reserved. The check reads only the Reserved numbers section.
5. **G1 goes in its own workflow, not `verify`** (ticket scope: `ci.yml` is BE-02's, and see D2).

## Decisions for the PM to confirm

Approving the plan confirms these. D1, D3, D4 and D6 go into ADR 0101 (Proposed).

| # | Decision | Why |
|---|---|---|
| D1 | `scripts/merge-pr.sh <pr> <full-sha> [--dry-run]` refuses, in this order: bad arguments (not a number, not 40 hex); PR not open; draft; base not `main`; head ≠ `<sha>`; `mergeable` is `CONFLICTING`; `behind_by` > 0 against live `main`; any required check missing, pending or not `success` on `<sha>`; any other check run on `<sha>` concluded `failure`, `cancelled`, `timed_out` or `action_required`. Then it runs exactly `gh pr merge <pr> --merge --match-head-commit <sha>` and checks that the merge commit's first parent is the `main` it compared against. It contains no `--admin`, `--auto` or `--squash`/`--rebase`. | Each refusal maps to a retro incident: already merged (PRs 16, 17), new commits after review, behind `main` (the ADR collision only shows on an up-to-date branch), red or unfinished checks, short SHA (PR 10). |
| D2 | Required checks for the script: `verify`, `api-smoke` and `adr-numbers`. G1 does **not** join `pnpm verify`. | The ticket names `verify` and `api-smoke`; adding `adr-numbers` is what makes G1 bite at merge. Kept out of `pnpm verify` because a ticket branch can't pass it before the PM's fold-in records its numbers (ticket sessions don't edit the register), and every report must show `pnpm verify` green. With the fold-in landing before merge, the check is red only in the window the PM owns. **If the PM prefers**, D2 can drop `adr-numbers` from the script and leave G1 as advice. |
| D3 | G1 reads the register's "Reserved numbers" table only. A number counts as reserved when its row's ticket cell doesn't start with "not assigned". It understands `0006, 0007, 0009–0019`, en and hyphen ranges, and ignores `onward` rows. A row it can't parse is itself an error, so the register can't silently fall out of the check. On success it prints the next unreserved number, for `pm-state.md`. | Finding 3 and the steering-cache note. The index tables are summaries the fold-in writes; checking them too is listed under "Not in scope". |
| D4 | G3 blocks, when the shell's directory is outside this session's checkout: `git commit, push, pull, merge, rebase, reset, revert, checkout, switch, restore, cherry-pick, am, stash, tag, clean`, and `gh pr merge`. A command starting `cd /abs…` or `cd ~…`, or using `git -C`, is trusted. Reads (`git status`, `log`, `diff`, `fetch`) pass. Exit 2 with a message naming both folders and the `cd "<home>" &&` fix. | The retro's list plus the other writes that move a checkout's state (`pull`, `revert`, `restore`, `am`, `tag`, `clean`). A trusted `cd` keeps the PM's deliberate work in other worktrees possible. |
| D5 | Tests for all three guards use Node's built-in runner (`node --test`, `.mjs`), live in `scripts/tests/`, and run in the new workflow. No new dependency, and `vitest.config.js` is untouched. | Vitest's `include` covers only `packages/*` and `apps/api`, and BE-02 is about to change that file. `node:test` needs no install, so the guard workflow stays fast and independent of the lockfile BE-02 is changing. G2's tests put a fake `gh` first on `PATH` that answers from fixtures and logs every call, so no test ever reaches GitHub. |
| D6 | One workflow, `.github/workflows/guards.yml`, on `pull_request` and `push` to `main`, no path filters, two jobs: `adr-numbers` (runs G1) and `guard-tests` (`node --test scripts/tests/`). Actions pinned by SHA as in `ci.yml`; Node from `package.json` via `setup-node` with no pnpm install. | A required check must always run (the rule in `ci.yml`'s comment). Two jobs so a failing guard test never reads as an ADR collision. |
| D7 | `.github/rulesets/main.json` is left as it is. | It isn't enforced while the repo is private. ADR 0101 says what it gains when GitHub Pro returns protection: `api-smoke` and `adr-numbers` as required checks, beside `verify`. Changing it now would record a gate nobody enforces. |

## Files

| File | Change |
|---|---|
| `scripts/check-adr-numbers.mjs` | New. Exports `parseRegister(markdown)` and `checkAdrNumbers({ files, register })` returning `{ errors, next }`; the CLI part reads `docs/adr`, prints, exits 0 or 1. |
| `scripts/merge-pr.sh` | New, executable. Bash with `set -euo pipefail`; reads GitHub through `gh pr view --json` and `gh api` (`compare/main...<sha>`, `commits/<sha>/check-runs`), parses with `jq`. |
| `.claude/settings.json` | New, committed: one `PreToolUse` hook on `Bash`. `.claude/worktrees/` stays ignored through `.git/info/exclude`; ESLint and Prettier already ignore `.claude/`. |
| `.claude/hooks/git-in-own-worktree.mjs` | New. G3, both hook events (see change 3). |
| `scripts/tests/check-adr-numbers.test.mjs` | New. G1 unit tests plus one run of the CLI against the real `docs/adr`. |
| `scripts/tests/merge-pr.test.mjs` | New. Runs the script against a fake `gh` (`scripts/tests/fixtures/gh`) and fixture JSON. |
| `scripts/tests/git-in-own-worktree.test.mjs` | New. Builds a throwaway repo with a worktree in a temp folder and feeds the hook JSON on stdin. |
| `.github/workflows/guards.yml` | New. D6. |
| `docs/adr/0101-merges-are-gated-by-a-script-while-main-is-unprotected.md` | New, status Proposed. |

Not touched: `ci.yml`, `package.json`, `pnpm-lock.yaml`, `vitest.config.js`, the register, the roadmap, traceability, `CLAUDE.md`.

## Order of work (test-first)

- [ ] **Task 1, G1.** Write `check-adr-numbers.test.mjs` first, red: register parsing (single, list, en-dash and hyphen ranges, `onward`, `not assigned`, an unparsable row is an error, index tables ignored); a clean folder passes and prints the next free number; a duplicate number fails naming both files; an unreserved number fails naming the file and the PM; `0000-template.md` and `README.md` are ignored. Then the script, green. Then the CLI on this branch's `docs/adr`. Commit `feat(scripts): fail CI when two ADRs share a number or one isn't reserved (ENG-08)`.
- [ ] **Task 2, G2.** Write `merge-pr.test.mjs` first, one test per refusal in D1, each asserting a non-zero exit, the reason on stderr, and that the fake `gh` log holds no `pr merge` call. The good case asserts the logged call is exactly `pr merge 42 --merge --match-head-commit <sha>`. `--dry-run` on the good case exits 0 and logs no merge. A static test asserts the script text has no `--admin`, `--auto`, `--squash` or `--rebase`. Then the script. Commit `feat(scripts): add merge-pr.sh, the merge gate while main is unprotected (ENG-08)`.
- [ ] **Task 3, G3.** Write `git-in-own-worktree.test.mjs` first: allowed in own worktree, a subfolder of it, `cd /abs && git commit`, `git -C … commit`, `git status` anywhere, a non-git command anywhere; blocked in the root checkout, a subfolder of the root, a folder outside any repo, and `ls && git push` from the root. Then the hook and `.claude/settings.json`. Commit `feat(claude): block git writes from a shell outside the session's checkout (ENG-08)`.
- [ ] **Task 4, workflow.** `guards.yml` per D6. Commit `ci: run the ADR-number check and the guard tests in their own workflow (ENG-08)`.
- [ ] **Task 5, ADR 0101.** Context (private on Free since 2026-12-11, the 403, retro findings), decision (merges only through the script, on the owner's yes; the required checks of D2), alternatives (GitHub Pro; making the repo public; trusting reviewers' discipline; a post-merge revert bot), consequences (the gate is advisory against anyone with write access who skips it; the gap between the script's last read and GitHub's merge, where `main` can move; what to do when Pro returns: apply `main.json` with the three checks and keep the script as the PM's single merge command). Commit `docs(adr): 0101, merges are gated by merge-pr.sh while main is unprotected (ENG-08)`.
- [ ] **Task 6, verify and report.** `pnpm verify`; `node --test scripts/tests/`; the evidence below; re-read the diff; push; open the PR with `Closes #130`; report.

## How each done-when line is proven

"Each guard is shown to fail on a seeded bad case and pass on a good one":

| Guard | Bad case (must fail) | Good case (must pass) | Evidence |
|---|---|---|---|
| G1 | A second `0097-*.md`; an `0150-*.md` with no reservation (unit tests, and once on the real folder in a scratch copy) | The real `docs/adr` with the register on this branch once 0101 is recorded | Test names; CLI output for both; the `adr-numbers` run on the PR (red before the fold-in, green after; see D2) |
| G2 | Each D1 refusal against the fake `gh` | The good fixture: exactly one `gh pr merge <n> --merge --match-head-commit <sha>` | Test names; plus a live `--dry-run` on ENG-08's own PR: with a wrong SHA, with a short SHA, and at its real head once CI is green |
| G3 | Root checkout, its subfolder, outside any repo, `ls && git push` | Own worktree, subfolder, explicit `cd`, `git -C`, reads | Test names; plus one live run of the hook script with a hand-built JSON from this session |

"ADR 0101 records that merges are gated by script while the repo is private on GitHub Free": the ADR file.

Roadmap §7 that applies: test-first and `pnpm verify` green (Quality); an ADR in the same PR (Architecture). No user interface, so no simulator pass. Edge cases walked: empty (no ADR files, empty register, PR with no check runs), error (`gh` fails: `set -e` stops before any merge, tested), slow (checks pending, refused), duplicate and retry (a second run after a merge says "not open"), concurrent (two branches with the same ADR number, the point of G1; `main` moving between the script's read and the merge, named in the ADR as the remaining gap).

## Risks

- **The hook only protects sessions started after the merge**, since worktrees are cut from `main`. The retro advises a week's trial; the ADR says what would make us drop it (false blocks of deliberate work).
- **`CLAUDE_PROJECT_DIR` in a worktree session.** The hook assumes it names the session's checkout. I will confirm it with a throwaway hook in a session started in a worktree. If it names the root checkout instead, the hook can't tell a worktree session's home, and I return to the PM with that finding before building Task 3 further.
- **The script is advisory.** Anyone with write access can still merge in the web UI or with `gh pr merge` directly. Only GitHub Pro closes that; the ADR says so.

## Not in scope (proposed tickets)

- **Drop the register's "onward | not assigned" row** (retro G1 follow-on): every reserving PR edits it, which is how PRs 13 and 14 conflicted; G1's output now gives the next free number. PM's register.
- **Require an index row for each ADR** in the register's per-ticket tables, once the PM wants G1 to cover them.
- **G4 (`CLAUDE.md` line on who merges) and a line naming `scripts/merge-pr.sh` as the only merge route**, and the matching `pm-state.md` merge rule: steering files, PM's call.
- **Update `ci.yml`'s comment** that calls `api-smoke` "not a required check yet", after BE-02 lands.

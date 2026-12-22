# 0135. CI is optional to merge

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-22 |
| **Ticket** | `ENG-18` |
| **Requirements** | Roadmap §7 (Quality); amends ADR 0101 |

## Context

The ruleset on `main` required `verify` and `api-smoke` to pass on a branch up to date with `main`, and `scripts/merge-pr.sh` refused a merge unless every check was green. The owner decided on 2026-12-20, and confirmed on 2026-12-22, that a pull request can merge without passing CI.

## Decision

1. The ruleset on `main` has no required status checks. It still requires a pull request and still blocks a force-push or a deletion.
2. `scripts/merge-pr.sh` warns, naming each check that failed, is still running or never ran, and then merges.
3. The script still refuses a pull request that isn't open, is a draft, targets another branch, conflicts, is behind `main`, or whose head isn't the reviewed SHA. It also stops when it can't read the checks from GitHub.
4. CI still runs on every pull request and on `main`. A ticket's report still needs `pnpm verify` green.
5. The PM names any check that isn't green when asking for the owner's yes.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Keep the checks required | The owner doesn't want a merge to wait for CI. |
| Keep them required, with a bypass for the owner | The PM merges with the owner's account, so it would bypass every time. |
| A `--skip-ci` flag on the script | The owner asked for optional checks, not an exception to ask for each time. |

## Consequences

- Code that fails a check can reach `main`, and every new branch then starts from it. The `verify` run on `main` is where that shows.
- GitHub no longer requires an up-to-date branch. Only the script checks it, so a merge in the web interface can combine two changes that were never tested together.
- `adr-numbers` no longer stops a merge that leaves out the PM's fold-in.
- To require the checks again, put the `required_status_checks` rule back in `.github/rulesets/main.json`, apply it, and make the script refuse again.

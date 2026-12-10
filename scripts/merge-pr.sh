#!/usr/bin/env bash
# G2 (ENG-08, ADR 0101): the merge gate while `main` has no branch protection.
#
# Usage: scripts/merge-pr.sh <pr-number> <reviewed-head-sha, full 40 characters> [--dry-run]
#
# Merges only when, read from GitHub at this moment: the pull request is open, not a draft and
# based on main; its head is the reviewed SHA; it doesn't conflict; it is not behind main; and
# `verify`, `api-smoke` and `adr-numbers` passed on that exact head (posted by GitHub Actions),
# with no other check failed or still running. Then it runs one command:
#   gh pr merge <pr> --merge --match-head-commit <sha>
# so GitHub itself refuses if the head moves in between. It has no way to skip a check.
set -euo pipefail

readonly REQUIRED_CHECKS=(verify api-smoke adr-numbers)
readonly ACTIONS_APP_ID=15368 # GitHub Actions, as in .github/rulesets/main.json
readonly BASE=main

usage() {
  echo "Usage: scripts/merge-pr.sh <pr-number> <reviewed-head-sha> [--dry-run]" >&2
  exit 2
}
refuse() {
  echo "Refused: $*" >&2
  exit 1
}

[ $# -ge 2 ] && [ $# -le 3 ] || usage
pr=$1 sha=$2 mode=${3:-}
[[ $pr =~ ^[1-9][0-9]*$ ]] || usage
[ -z "$mode" ] || [ "$mode" = --dry-run ] || usage
[[ $sha =~ ^[0-9a-f]{40}$ ]] ||
  refuse "'$sha' is not a full 40-character SHA. Pass the reviewed head as: \$(git rev-parse <short-sha>)"
short=${sha:0:12}

# 1. The pull request as it is now.
view=$(gh pr view "$pr" --json number,state,isDraft,baseRefName,headRefOid,mergeable,url)
field() { jq -r ".$1" <<<"$view"; }
state=$(field state) head=$(field headRefOid)
echo "Pull request $pr: $state, head ${head:0:12}, $(field url)"
[ "$state" = OPEN ] || refuse "pull request $pr is $state, not open. Someone already acted on it: re-read before anything else."
[ "$(field isDraft)" = false ] || refuse "pull request $pr is a draft."
[ "$(field baseRefName)" = "$BASE" ] || refuse "pull request $pr targets $(field baseRefName), not $BASE."
[ "$head" = "$sha" ] || refuse "the head is ${head:0:12}, not the reviewed $short. Review the new commits first."
case $(field mergeable) in
  MERGEABLE) ;;
  CONFLICTING) refuse "pull request $pr conflicts with $BASE." ;;
  *) refuse "mergeable is $(field mergeable): GitHub hasn't worked it out yet. Try again in a minute." ;;
esac

# 2. Up to date with main. GitHub reports BEHIND only under a protection rule, so ask directly.
behind=$(gh api "repos/{owner}/{repo}/compare/$BASE...$sha" | jq -r '.behind_by')
[[ $behind =~ ^[0-9]+$ ]] || refuse "couldn't read how far $short is behind $BASE."
[ "$behind" -eq 0 ] ||
  refuse "$short is $behind commits behind $BASE. Run 'gh pr update-branch $pr', wait for CI, review what changed, then pass the new head."
echo "Up to date with $BASE."

# 3. Checks on this exact head. A required check that never ran counts as a failure.
runs=$(gh api "repos/{owner}/{repo}/commits/$sha/check-runs?per_page=100")
problems=$(jq -r --argjson app "$ACTIONS_APP_ID" --arg short "$short" '
  ($ARGS.positional) as $required
  | .check_runs as $all
  | ($required[] as $name
      | [$all[] | select(.name == $name and .app.id == $app)] as $mine
      | if ($mine | length) == 0 then "\($name): never ran on \($short)"
        else $mine[]
          | if .status != "completed" then "\($name): still \(.status)"
            elif .conclusion != "success" then "\($name): concluded \(.conclusion)"
            else empty end
        end),
    ($all[] | select(.name as $n | $required | index($n) | not)
      | if .status != "completed" then "\(.name): still \(.status)"
        elif (.conclusion | IN("success", "neutral", "skipped")) then empty
        else "\(.name): concluded \(.conclusion)" end)
  ' --args "${REQUIRED_CHECKS[@]}" <<<"$runs")
if [ -n "$problems" ]; then
  echo "$problems" | sed 's/^/  /' >&2
  refuse "the checks on $short are not all green."
fi
echo "Checks green on $short: ${REQUIRED_CHECKS[*]}."

if [ "$mode" = --dry-run ]; then
  echo "Dry run: every check passed; would run: gh pr merge $pr --merge --match-head-commit $sha"
  exit 0
fi

# 4. Merge, pinned to the reviewed head.
gh pr merge "$pr" --merge --match-head-commit "$sha"
merged=$(gh pr view "$pr" --json state,mergeCommit)
[ "$(jq -r .state <<<"$merged")" = MERGED ] || refuse "gh reported no error, but pull request $pr is not merged. Re-read it."
echo "Merged pull request $pr as $(jq -r '.mergeCommit.oid[0:12]' <<<"$merged")."

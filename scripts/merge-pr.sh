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
compare=$(gh api "repos/{owner}/{repo}/compare/$BASE...$sha")
behind=$(jq -r '.behind_by' <<<"$compare")
base_sha=$(jq -r '.base_commit.sha' <<<"$compare")
[[ $behind =~ ^[0-9]+$ ]] || refuse "couldn't read how far $short is behind $BASE."
[[ $base_sha =~ ^[0-9a-f]{40}$ ]] || refuse "couldn't read $BASE's head from the compare."
[ "$behind" -eq 0 ] ||
  refuse "$short is $behind commits behind $BASE. Run 'gh pr update-branch $pr', wait for CI, review what changed, then pass the new head."
echo "Up to date with $BASE at ${base_sha:0:12}."

# 3. Checks on this exact head. A required check counts only from GitHub Actions, and one that
# never ran counts as a failure. A run from another app under a required name is judged with
# the other checks, so its failure isn't hidden. Commit statuses (the older API) count too.
runs=$(gh api "repos/{owner}/{repo}/commits/$sha/check-runs?per_page=100")
statuses=$(gh api "repos/{owner}/{repo}/commits/$sha/status")
problems=$(jq -r --argjson app "$ACTIONS_APP_ID" --arg short "$short" '
  ($ARGS.positional) as $required
  | .check_runs as $all
  | if .total_count > ($all | length)
    then "\(.total_count) check runs on \($short), only \($all | length) read: check them by hand"
    else empty end,
    ($required[] as $name
      | [$all[] | select(.name == $name and .app.id == $app)] as $mine
      | if ($mine | length) == 0 then "\($name): never ran on \($short)"
        else $mine[]
          | if .status != "completed" then "\($name): still \(.status)"
            elif .conclusion != "success" then "\($name): concluded \(.conclusion)"
            else empty end
        end),
    ($all[] | select((.name as $n | $required | index($n)) and .app.id == $app | not)
      | (if .app.id == $app then .name else "\(.name) (\(.app.slug))" end) as $label
      | if .status != "completed" then "\($label): still \(.status)"
        elif (.conclusion | IN("success", "neutral", "skipped")) then empty
        else "\($label): concluded \(.conclusion)" end)
  ' --args "${REQUIRED_CHECKS[@]}" <<<"$runs")
problems+=$(jq -r '.statuses[] | select(.state != "success") | "\n\(.context) (status): \(.state)"' <<<"$statuses")
problems=$(sed '/^$/d' <<<"$problems")
if [ -n "$problems" ]; then
  echo "$problems" | sed 's/^/  /' >&2
  refuse "the checks on $short are not all green."
fi
echo "Checks green on $short: ${REQUIRED_CHECKS[*]}."

if [ "$mode" = --dry-run ]; then
  echo "Dry run: every check passed; would run: gh pr merge $pr --merge --match-head-commit $sha"
  exit 0
fi

# 4. Merge, pinned to the reviewed head. --match-head-commit can't pin main, so afterwards check
# that the merge landed on the main that was compared, and say so loudly if it didn't.
gh pr merge "$pr" --merge --match-head-commit "$sha"
merged=$(gh pr view "$pr" --json state,mergeCommit)
[ "$(jq -r .state <<<"$merged")" = MERGED ] || refuse "gh reported no error, but pull request $pr is not merged. Re-read it."
merge_sha=$(jq -r '.mergeCommit.oid // empty' <<<"$merged")
if [[ ! $merge_sha =~ ^[0-9a-f]{40}$ ]]; then
  echo "WARNING: pull request $pr is merged, but GitHub reported no merge commit, so whether it landed on ${base_sha:0:12} is unchecked. Run: git fetch origin && git log --first-parent -2 origin/$BASE" >&2
  exit 3
fi
if ! parent=$(gh api "repos/{owner}/{repo}/commits/$merge_sha" | jq -r '.parents[0].sha'); then
  echo "WARNING: pull request $pr is merged as ${merge_sha:0:12}, but its parents couldn't be read, so whether it landed on ${base_sha:0:12} is unchecked. Run: git fetch origin && git log --first-parent -2 origin/$BASE" >&2
  exit 3
fi
if [ "$parent" != "$base_sha" ]; then
  {
    echo "WARNING: pull request $pr merged as ${merge_sha:0:12}."
    echo "WARNING: its first parent ${parent:0:12} is not ${base_sha:0:12}, the $BASE this script checked."
    echo "WARNING: $BASE moved in between, so the merged result was never tested as a whole."
    echo "WARNING: watch the push run of verify on $BASE now."
  } >&2
  exit 3
fi
echo "Merged pull request $pr as ${merge_sha:0:12} onto $BASE at ${base_sha:0:12}."

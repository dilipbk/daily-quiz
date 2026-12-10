# Issue tracker: GitHub

Issues for this repo live in GitHub Issues at `dilipbk/daily-quiz`, one issue per roadmap ticket. Use the `gh` CLI for all operations. State lives on the private Project board "Octoday tickets" (https://github.com/users/dilipbk/projects/2, project number 2, owner `dilipbk`). The roadmap stays the plan; the board only tracks state (`CLAUDE.md`, Working agreements).

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`, then add it to the board with `gh project item-add 2 --owner dilipbk --url <issue-url>`.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,labels --jq '[.[] | {number, title, labels: [.labels[].name]}]'`, with `--label` and `--state` filters as needed.
- **Sub-issues**: `gh issue edit <parent> --add-sub-issue <child>`. Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Comment**: `gh issue comment <number> --body "..."`.
- **Labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`. The set is `role:*`, `size:S`/`M`/`L`, `phase:0` to `phase:5`, `owner-decision` and `docs`, plus GitHub's defaults. Don't create new ones.
- **Move a card**: `gh project item-edit` needs the project, item, field and option ids. Look them up with `gh project field-list 2 --owner dilipbk --format json` and `gh project item-list 2 --owner dilipbk --format json`. The Status options are Backlog, Ready, In progress, In review, Blocked on owner and Done. The PM moves cards.
- **Close**: `gh issue close <number> --comment "..."`. A ticket pull request says `Closes #N`.

Infer the repo from `git remote -v`; `gh` does this automatically inside a clone.

## Pull requests as a triage surface

**PRs as a request surface: no.** Ticket pull requests are the team's own work, not requests to triage.

## When a skill says "publish to the issue tracker"

Create a GitHub issue and add it to the board, in Backlog.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above. The roadmap row (`docs/roadmap.md`) and the spec sections it cites are part of the ticket.

## Not configured

`/wayfinder` is not set up: the roadmap is the map, and its dependencies live in its rows.

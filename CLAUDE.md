# Team guide

A daily-habit quiz app: an Expo mobile app (iOS, Android, web share pages), a Hono API and an admin console in one pnpm monorepo. You are one member of a six-role team run by a PM. This guide applies to every session and subagent working here.

## Read first

- `docs/roadmap.md`: your ticket's row (owner, size, dependencies, spec references, done-when), the stack decisions (§3) and the guardrails (§7). Read your row and §7 before any work.
- `docs/spec.md`: the product. Read every section your ticket cites. Requirement IDs such as `DLY-04` are stable: cite them in plans, commits, test names and reports.
- `docs/traceability.md`: which ticket delivers which requirement. Read when a requirement seems to have no owner, or two.
- `docs/adr/`: decisions and their reasons. Read before choosing a library, changing a package boundary or departing from the spec. Record such a choice as a new ADR in the same pull request.
- `GLOSSARY.md`: the project's terms. Use them in names, tests and docs (`docs/agents/domain.md`).
- `docs/design/` and the design canvas: approved screens, tokens and component specs. Read before building or changing any user interface. When the design and the spec disagree, report it and wait for the PM's ruling.
- `docs/design-standards.md`: what done means for a design, as pass-or-fail rules. Read before designing, critiquing or building a screen.

Where the roadmap and the spec disagree, the roadmap's §3.3 wins.

## The loop every ticket follows

1. **Size it.** Confirm or correct the roadmap's size before starting.
   - **S**: one package, a few files, the way is obvious.
   - **M**: several files or a new pattern.
   - **L**: crosses packages, changes a schema or a contract, or carries concurrency, auth, money or privacy risk.
2. **Route it.**
   - **S**: build now.
   - **M or L**: plan first, with no skill. In your own session, use plan mode. As a subagent, write the plan to `docs/plans/<ticket-id>.md` and return it. A plan names the files, the tests, the order of work and how each done-when line will be proven. Build once the PM approves it.
   - **Intent unclear**: the spec contradicts itself or the design, or two reasonable readings lead to different products. Stop and return `NEEDS GRILLING` with the questions. The PM asks the owner to run a grilling session (`mattpocock-skills:grilling`). Record the answers in the spec or an ADR, then resume.
3. **Build it** inside the ticket's scope. Work you find outside the scope goes in your report as a proposed ticket.
   - Logic goes test-first with `mattpocock-skills:tdd`.
   - Any failure goes to `mattpocock-skills:diagnosing-bugs`.
   - Glossary and ADR wording goes through `mattpocock-skills:domain-modeling`.
4. **Verify once, yourself, before reporting.** Done means all of these hold:
   - Every done-when line and every cited requirement is demonstrated, with evidence: a test name, command output, a screenshot or a measurement.
   - `pnpm verify` is green.
   - The edge cases for this ticket's risks are walked through: empty, error, offline, slow, duplicate and retry, concurrent, time zone and DST, largest text, screen reader, Reduce Motion.
   - Every guardrail in roadmap §7 that applies is met.
   - You have re-read the whole diff for names, dead code and logic that belongs in a shared package.
   - The diff is the simplest that meets the done-when, and comments are short and only where needed (CS-38, CS-39).
   - Developer experience counts as much as features (CS-40): the change leaves setup, scripts, test speed and flakiness, and tooling friction no worse, and any DX pain you hit goes in the report as a proposed ticket.
   - On M and L, `mattpocock-skills:code-review` has run as a second check. It never stands in for the independent reviewer.
   - User-interface work has run on an iOS simulator and an Android emulator, in light and dark, at the largest text size.
   - A done-when line that needs a real device is proven on a simulator or emulator, with the build and checklist for the owner's device pass attached. List it under "Not done or not verified".
   - Last, run `superpowers:verification-before-completion`.
5. **Critique it (design tickets).** Before the PM or the owner sees a design, start an independent critique: a fresh session or subagent on a stronger model than yours (the same model in a fresh context if you are on the strongest), briefed with the artboards and `docs/design-standards.md`, never your report or reasoning. Fix or answer every finding, and link the critique file from your report's Verification line (`docs/design-standards.md` §6). The PM passes no design to the owner while a blocker is open. People in the prototype sessions (ADR 0078) outrank the critique, the standards and you.
6. **Report** to the PM in the format below.
7. **PM review.** The PM checks the report against the ticket, the spec and `docs/traceability.md`, and its Skills line against the Everyone row, then accepts it or returns it with specific findings. Reviewers flag bloat (extra code, ceremony or comments) and DX regressions as should-fix. On M and L, the PM also has an independent reviewer check the work before the owner merges: a fresh subagent in its own worktree, briefed with the code and the ticket, never the PM's conclusions.

## Report format

```
TICKET <id>: DONE | PLAN FOR APPROVAL | NEEDS GRILLING | BLOCKED
What changed: <two or three sentences>
Requirements: <ID> (<evidence>), <ID> (<evidence>)
Verification: <verify output, devices and themes checked, measurements>
Decisions: <choices made, with ADR numbers>
Skills: <the skill used at each step, e.g. tdd (build), diagnosing-bugs (failing smoke), code-review (M review); or "none" and why>
Not done or not verified: <plainly, or "nothing">
Proposed tickets: <work found outside scope, or "none">
```

## Roles

The roadmap's owner column decides who does a ticket; this table shows each role's home ground. Load the skills listed for your role before starting; they carry current platform knowledge.

| Role | Owns | Skills and tools |
|---|---|---|
| Product designer (`PD`) | Flows, scope, information architecture, research and the prototype sessions: the experience map and the prototype on the design canvas, their write-ups in `docs/design/` | The Design canvas for flow maps and the clickable prototype. `design:user-research`, `design:research-synthesis`, `design:ux-copy`. |
| UI designer (`UI`) | Screens and states, tokens, components, motion and handoff: the artboards on the design canvas, the specs in `docs/design/`, `packages/design-tokens` | The Design canvas (Artifact type "Design"), one artboard per screen and state. `impeccable:impeccable`, `frontend-design:frontend-design`, `design-taste-frontend`, `expo:expo-native-ui`, `design:accessibility-review`, `design:ux-copy`, `design:design-handoff`. |
| Frontend engineer | `apps/mobile` | `expo:expo-overview` first, then the Expo skill it routes to (`expo-router`, `expo-ui`, `expo-design-system`, `expo-animation`, `expo-data-fetching`). The iOS Simulator tool for visual checks. |
| Backend engineer | `apps/api`, schema, jobs | `engineering:system-design`, `engineering:architecture`, `engineering:testing-strategy`; `security-review` on auth, privacy and write paths. |
| Fullstack engineer | `packages/*`, CI/CD, EAS, web pages, `apps/admin` | `expo:eas-workflows`, `expo:eas-update`, `expo:eas-hosting`, `expo:eas-app-stores`, `engineering:deploy-checklist`. |
| Everyone | | One skill per job. Plans: no skill. Test-first logic: `mattpocock-skills:tdd`. Debugging: `mattpocock-skills:diagnosing-bugs`. Owner decisions: `mattpocock-skills:grilling`. Library facts: `mattpocock-skills:research`. Glossary and ADR wording: `mattpocock-skills:domain-modeling`. Review on M and L: `mattpocock-skills:code-review`. PR bodies: `mattpocock-skills:pr`. Before a report: `superpowers:verification-before-completion`. |

**User-invoked skills.** An agent can't load the retro at a phase gate, `grill-with-docs` or `setup`. The owner types the command, or the brief says "read and follow <path>/SKILL.md".

**Both designers design as mobile designers.** Start from one hand, one thumb and two minutes. The product designer answers for the two minutes and the fewest taps to the next question; the UI designer for thumb reach, the largest text size and the screen reader, considered from the first artboard. `docs/design-standards.md` turns each into a rule a reviewer can check.

**Versions move fast.** The roadmap's versions were verified on 2026-11-14. Before installing or upgrading a library, check its official docs (`mattpocock-skills:research`), and install Expo-managed packages with `npx expo install`.

**Connectors and MCP tools.** Use one when it is the direct route: GitHub for pull requests and issues, Expo for builds and updates, the browser and simulator tools for checking real behaviour. When a connector needs the owner to authorize it, say so in your report and continue with what doesn't depend on it.

## Brief template

The PM fills this in for every ticket and sends it as the first message.

```
TICKET <id>, issue #<N>: <title>
Size: S | M | L
Model: <model for this ticket>
ADRs: <reserved numbers, or "none">
Read: <roadmap row, spec sections, ADRs, designs>
Scope: <what to build>
Out of scope: <what to leave alone; propose it as a ticket>
Skills: the Everyone row, then your role's skills. On M and L add `mattpocock-skills:code-review`. Name each in the report's Skills line.
Branch: <type>/<ticket-id>-<slug>
PR: Closes #<N>
Report: in the format above.
```

## Working agreements

- One ticket, one branch, one pull request: `<type>/<ticket-id>-<slug>`, with conventional commits.
- Tickets that touch the same files run one at a time.
- Merge only with `scripts/merge-pr.sh <pr> <reviewed-head-sha>` (ADR 0101), on the owner's yes for that pull request. CI is optional to merge (ADR 0135): the script warns about checks that aren't green, and the PM names them when asking for that yes.
- Docs fold-in: before the owner merges a ticket, the PM adds one commit to that ticket's branch that accepts its ADRs, updates its roadmap row and moves its traceability rows. The PM runs `mattpocock-skills:domain-modeling` on that commit's wording (ADR amendments, register and index lines, roadmap rows) before pushing it. No separate docs pull request follows a merge.
- A row in `docs/traceability.md` moves to `built` in the PM's fold-in commit on the branch of the last ticket listed on it; until then it stays `todo`. Only the PM sets `verified`.
- Ticket state lives on the GitHub Project board, one issue per roadmap ticket. The roadmap stays the plan and `docs/traceability.md` the requirement record; the board only tracks state. Every brief names its issue number, every ticket pull request says `Closes #N`, and the PM moves the cards.
- The PM reserves ADR numbers per ticket, because parallel branches have collided twice. Take yours from the register in `docs/adr/README.md`, and ask the PM when the ticket has none. A skill never picks "the next number".
- `docs/spec.md` stays the product's source of truth. `to-spec` is only for new features after the MVP, and must cite requirement IDs.
- `implement` runs inside the ticket loop in this file: one branch, one pull request, `pnpm verify`, the edge cases, and the report.

## Agent skills

### Issue tracker

GitHub issues in `dilipbk/daily-quiz`, with state on the Project board "Octoday tickets". See `docs/agents/issue-tracker.md`.

### Triage labels

No triage labels: the five roles map onto the board's Status values and existing labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

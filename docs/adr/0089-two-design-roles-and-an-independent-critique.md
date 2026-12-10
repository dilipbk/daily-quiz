# 0089. Two design roles, written standards and an independent critique before the owner sees a design

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-10, accepted 2026-12-10 |
| **Ticket** | None; the owner's agreement of 2026-12-10, written down in pull request 118 |
| **Requirements** | Roadmap §6 Phase 1 (DS-01 to DS-12), G1; spec §12, §13; ADR 0078 |

## Context

The team guide had one "Product and UI/UX designer" role on every DS ticket. Flows and research pulled against screens, tokens and handoff in one session, and nothing said when a design was done beyond each ticket's done-when line. The owner was the first reviewer of every design, so problems a reviewer could have caught reached the owner. On 2026-12-10 the owner asked for design to work like a senior team.

## Decision

Design has two roles: a product designer (`PD`: flows, scope, information architecture, research and the prototype sessions) and a UI designer (`UI`: screens and states, tokens, components, motion and handoff). `docs/design-standards.md` states when a design is done, as pass-or-fail rules. Before the PM or the owner sees a design, an independent critique on a stronger model, briefed with the artboards and the standards but not the designer's reasoning, checks it, and the designer fixes or answers each finding. The prototype sessions of ADR 0078 outrank the standards, the critique and the designers.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Keep one design role | One session holding research, flows and pixels gave each less attention, and the owner wanted the split. |
| Standards without a critique | Rules nobody checks before the owner's review leave the owner as the first reviewer. |
| The designer critiques their own work | A reviewer who shares the designer's reasoning tends to confirm it. |
| The PM runs every critique | It adds a hand-off per ticket; a fixed brief copied into the critique file lets the PM check independence afterwards instead. |
| Let the critique, not users, settle disputes of taste | A model's taste is not evidence; five real sessions are (ADR 0078). |

## Consequences

- Every DS row names `PD` or `UI`; a row with two owners is led by the first.
- Each design ticket costs one more session, and the owner sees designs a little later, with blockers already gone.
- A critique file per ticket (`docs/design/<ticket-id>-critique.md`) records the brief, the critic's model and every verdict.
- Numbers the spec leaves open are marked as team defaults in the standards; the owner changes them through a pull request.
- Revisit if critiques mostly find nothing the PM would not, or if session findings keep contradicting the standards.

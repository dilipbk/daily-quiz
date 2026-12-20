# 0128. A frontend ticket finishes its screen on the fake server, never waiting for the backend

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |
| **Ticket** | none (the owner's direction of 2026-12-20) |
| **Requirements** | none |

## Context

ADR 0123 made each frontend ticket end in a screen, and frontend and backend run in parallel. But most frontend rows in the roadmap still list backend tickets as dependencies: FE-12 waits for BE-11 and BE-18, FE-17 for BE-15, FE-11 for BE-16 and BE-17. Today, the home screen, has an approved artboard for every state (DS-04 boards 1 to 6), yet half of it cannot start.

The owner wants to see each screen whole, in every state, before its backend exists. The app already has an in-process fake server with scenarios (ADR 0122), and `packages/contracts` already holds the shapes both sides build to.

## Decision

- A frontend ticket finishes its screen on the fake server, in every state its design shows. No frontend ticket depends on a backend ticket, and no backend ticket depends on a frontend ticket.
- A shape the screen needs and `packages/contracts` lacks lands first, with its fake data and scenarios, in its own small ticket. Both sides then build to it. ENG-16 is the first: the Daily 5 set, challenges, and the player's username and avatar.
- Wiring is a separate step. When the backend ticket for a screen merges, a wiring ticket (usually S) runs the screen against staging and fixes any drift from the contract. The device pass that needs staging moves to that ticket.
- The fake server stays the default for development and tests. A screen built on it ships behind its flag until it is wired.

## Alternatives considered

- **Keep the backend dependencies.** Screens wait for backend tickets that have not started, and the owner sees a half-built home screen for weeks.
- **Build screens on hard-coded data inside the components.** Quicker for one screen, but it skips the contract, so wiring later means rewriting the data layer. The fake server already answers through the real client.

## Consequences

- Frontend and backend tickets can be started in any order once the contract exists.
- A contract change now comes first and blocks both sides, so it must stay small and quick.
- Fake data can drift from what the backend really returns. The contract tests and the wiring ticket catch that drift.
- The roadmap drops the backend dependencies of FE-06, FE-10 to FE-17, FE-19 and FE-20. FE-06's done-when runs on the fake server. FE-12 and FE-17 each split out their part of Today (FE-12a, FE-17a).

### Revisit if

- a wiring ticket finds drift that costs more than the ticket that built the screen.

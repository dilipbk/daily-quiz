# 0118. A build ticket waits only for the designs it uses

| | |
|---|---|
| **Status** | Accepted (the owner's ruling) |
| **Date** | 2026-12-15 |
| **Ticket** | `FE-01` (issue #62) |
| **Requirements** | Roadmap §5 (G1), §6 (the FE rows, DS-11) |

## Context

The roadmap makes every FE ticket depend on DS-11, the full design handoff. DS-11 waits for G1 and DS-12, and G1 needs every MVP screen, the prototype sessions and the owner's sign-off. So FE-01 could not start, although the designs it builds are merged: DS-03 (tokens, themes, type, the native parts on board 16) and the navigation drawn in DS-04 and DS-05.

The owner ruled on 2026-12-15: "we need shell to start shell, home page to start homepage".

## Decision

An FE build ticket depends on the merged design tickets whose artboards and tokens it builds, not on DS-11 or G1.

- For FE-01 that is DS-03, plus the navigation in DS-04 and DS-05.
- The token export DS-11 lists ("tokens exported to `packages/design-tokens`") is done by the first build ticket that needs it, FE-01, from DS-03's `docs/design/tokens.json`.
- DS-11 keeps the rest of the handoff: component, motion and copy specs, and assets.
- G1 still gates what it lists: BE-05 and the end-to-end daily.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Wait for G1 | Build time sits idle while approved designs go unused. |
| Drop DS-11 | Its specs and assets are still needed before each screen. |
| Waive the rule ticket by ticket | The same question would come back on every row. |

## Consequences

- The PM rewrites each FE row's dependency, in that ticket's fold-in, to name the design tickets it uses.
- A build can start on a design that later changes at G1. The designer flags any change to a merged board, and the follow-up is a ticket.
- DS-11's row loses the token export.
- Revisit if a build has to be redone because a design moved after it started.

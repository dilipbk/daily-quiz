# 0123. Screens first: a component is built with the first screen that shows it

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-17 |
| **Ticket** | `FE-02b` (issue #171) |
| **Requirements** | Spec §12.9; roadmap §2 (rule 2), §6 (FE-02b, FE-02c, FE-03, FE-04, FE-06), §7; amends ADR 0043 |

## Context

The roadmap builds the component library first: FE-02b and FE-02c draw every component in every state in the gallery, then FE-03 and FE-04 build the session, then FE-06 puts it on Today. Until FE-06 nobody can play a question. After FE-02a, FE-05a and FE-05b the app has a shell, basic components and a data layer, and every tab is still a placeholder.

The owner ruled on 2026-12-17: screens and their UI/UX come first, and a component is built when a screen needs it.

The fixtures support this. In the fake Global Daily, the three `single_choice` questions need text and one code block. The images, maths, links and lists that FE-02b would also have drawn appear in none of them.

## Decision

A frontend ticket ends in a screen a person can open and use. It builds the components that screen shows, in the design system, and only in the states the screen can reach.

- A state that no screen reaches yet belongs to a named later ticket. The ticket's plan lists each one, so none is lost.
- Each component still has a gallery entry. The entry shows the states that exist, and the ticket that adds a state adds its panel.
- A screen that isn't ready for players sits behind a flag that is off by default (roadmap §7).
- Accessibility, themes, largest text and Reduce Motion are not deferred: they hold for every state that is built.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Finish the component library, then build screens (the roadmap until now) | Nobody can try the app for three more large tickets, and states are built before a screen has tested them. |
| Build screens with local, one-off parts and extract components later | The same part gets built twice, and the design system's checks come last. Roadmap §7 says a component is built once. |
| Drop the gallery, since screens now show the components | Error, incorrect and high-contrast states are slow to reach by playing. ADR 0043's reason still holds. |

## Consequences

- The question screen comes first, then Today and the result, then the timed session. FE-04 needs only the question screen, so it can run beside them.
- ADR 0043 said a component is done when its gallery entry shows every state. It is now done for a ticket when the entry shows every state that ticket builds. Spec §12.9's full matrix is met when the last ticket that adds a state merges.
- A component's file is edited by several tickets. Tickets that touch the same component run one at a time.
- A component's interface can change when a later state arrives. That costs less than guessing it from a board.
- Revisit if two tickets in a row have to rework a component's interface because a known later state was ignored.

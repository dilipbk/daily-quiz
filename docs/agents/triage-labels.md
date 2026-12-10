# Triage states

The skills speak in five canonical triage roles. Here this repo has no triage labels for them: ticket state is the board's Status field (https://github.com/users/dilipbk/projects/2), and the table maps each role onto it. No label was created for this setup.

| Role in mattpocock/skills | In our tracker | Fit |
|---|---|---|
| `needs-triage` | Status **Backlog** | Close. Backlog also holds triaged tickets that wait on a dependency. |
| `needs-info` | Status **Blocked on owner** | Close. Use it when the owner must answer; add `owner-decision` for a roadmap §8 decision. |
| `ready-for-agent` | Status **Ready** | Exact, for a ticket whose `role:*` label is an agent role (`role:fe`, `role:be`, `role:fs`, `role:pd`, `role:ui`, `role:pm`). |
| `ready-for-human` | Status **Ready** with `role:owner` or `role:own` | No Status of its own. The role label says who takes it. |
| `wontfix` | Existing GitHub label **`wontfix`**, and close the issue | No Status fits: Done means built. |

The board's In progress, In review and Done states have no triage role; triage doesn't set them.

When a skill says "apply the `ready-for-agent` label", set the Status as above. Don't create the label.

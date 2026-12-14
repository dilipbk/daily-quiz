# DS-07: handover to the finish run

Parts A and B are built; nothing is published.

## Done

- Part A: boards 1 to 8, 15 files, 177 frames. Part B: boards 9 to 20, 14 files, 141 frames (`b09.mjs` to `b20.mjs`, `g-settings.mjs`). 0 layout issues on all 29 files; measurements in `out/*.json`.
- `states.mjs --check docs/design/ds-07-compete-profile-settings.md` passes with both tables: every challenge state, and every MVP §7.11 group and row.
- The record has both parts (index, both tables, requirements, decisions 1 to 21, copy keys, checks, open points).
- ADR 0117 (Proposed) with q5 added to its consequences; spec 1.7: the §7.11 Privacy row reads "Profile visibility (V1, with PRF-04)", Appendix D and the status line say so.
- Part B boards looked at in light, dark, high contrast and largest text; fixes made (see the record's §6 and the run's report).

## Left for the finish run

1. Rebuild all boards (`for b in docs/design/checks/ds-07/b*.mjs; do pnpm exec node "$b"; done`), then publish to the canvas `cc59c603-b2df-402a-a1de-7ba1e824dbed` as README "Publish to the canvas" says: 29 `project/ds07-*.dc.html` files and `project/canvas.json`. `canvas.mjs`'s last group already takes boards 9 to 20.
2. `copy.tsv`: not written; the record's §5 lists the strings with a variable or a plural and proposed keys, parts A and B.
3. The critique (standards §6), `pnpm verify`, the PR.
4. `mattpocock-skills:domain-modeling` was not run on ADR 0117's and spec 1.7's wording (either part); the PM's fold-in should.

# DS-07 part A: handover

Stopped at the 200k-token limit (team rule), before the canvas publish.

## Done

- Boards 1 to 8 (plan A1 to A8): 15 files, 177 frames, 0 layout issues. Sources `b01.mjs` to `b08.mjs`, `g-compete.mjs`, `g-result.mjs`; measurements in `out/*.json`.
- `states.mjs --check docs/design/ds-07-compete-profile-settings.md` passes: every challenge state (draw and taken included) has frames.
- Record part A: `docs/design/ds-07-compete-profile-settings.md`, written so part B adds its rows ("Part B" markers).
- ADR 0117 (Proposed) with its register row; spec 1.7 (CHL-01, BDG-01, ONB-01, SAFE-01, §12.9, Appendix D).
- `canvas.mjs` (page "Compete, profile and settings (DS-07)", keys `ds07-*` only) and `README.md`.

## Left for part A

1. **Publish to the canvas** `cc59c603-b2df-402a-a1de-7ba1e824dbed`. Live version when checked: `1797270103-d704` (read `org`, title "Daily quiz app design canvas"). Not yet done: read `SKILL.md` (type instructions, 30 KB), re-read `project/canvas.json` (23 KB) into `out/canvas-base.json`, rebuild all boards, run `canvas.mjs`, then `publish_files` with the 15 `project/ds07-*.dc.html` and `project/canvas.json` (mode omitted, `shared_live` `org`, `artifact_title` as above). No `ds07-*` file is on the canvas yet. Do this in a fresh session: the file list alone costs about 25k tokens.
2. `copy.tsv`: not written; the record's §5 lists the strings with a variable or a plural and proposed keys.
3. `mattpocock-skills:domain-modeling` was not run on ADR 0117's and spec 1.7's wording; the PM's fold-in should.

## For part B

Boards 9 to 20 as `b09.mjs` on; `canvas.mjs`'s last group already takes boards 9 and up; add the §7.11 table to `states.mjs`. `lib.mjs` has no `tagProposed`, so a row with `proposed` throws.

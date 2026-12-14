# DS-07 board generator

Boards import DS-04's `lib.mjs` (never edited here) and write to `out/` (`board({ out, label })`).
Build a board: `pnpm exec node docs/design/checks/ds-07/b01.mjs` (Google Chrome at the macOS path, or `CHROME`). Build all: `for b in docs/design/checks/ds-07/b*.mjs; do pnpm exec node "$b"; done`.
`g-compete.mjs` holds the challenge parts (ChallengeCard, segmented control, sheets, menu, report picker); `g-result.mjs` the verdict and the comparison. Boards over 8000 px go out in parts (`-1`, `-2`), frame numbers running on.
Look at a board: `OUT=$PWD/docs/design/checks/ds-07/out sh docs/design/checks/ds-04/shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]`.
Only the `.json` measurements and `out/canvas.json` are committed.

Part A (boards 1 to 8: compete, challenges, block, report) and part B (boards 9 to 20: profile, badges, Settings, forced update) are built. Part B's helpers are in `g-settings.mjs` (Material list rows, switch, slider, dialogs, profile and badge parts); each Settings row carries `machine.set` for the second table in `states.mjs`.

## Checks

`pnpm exec node docs/design/checks/ds-07/states.mjs --check docs/design/ds-07-compete-profile-settings.md` prints the challenge-state table and the §7.11 table, and fails if a state or a §7.11 row has no frame, a row lacks a light and a dark frame, a board has a layout issue, or either of the record's tables differs.

## Publish to the canvas

As DS-04's README, with this folder's `canvas.mjs` (page "Compete, profile and settings (DS-07)", keys `ds07-*` only): `get_artifact`, `read_file project/canvas.json` into `out/canvas-base.json` right before publishing, `pnpm exec node docs/design/checks/ds-07/canvas.mjs docs/design/checks/ds-07/out/canvas-base.json`, then `publish_files` with only `project/ds07-*.dc.html` and `project/canvas.json`, `mode` omitted, `shared_live` `org`, `artifact_title` "Daily quiz app design canvas". On a version conflict, re-read and redo. Never touch another ticket's files.

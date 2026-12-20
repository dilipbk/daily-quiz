# DS-13 board generator

Boards import DS-04's `lib.mjs` and DS-06 and DS-07's parts (never edited here) and write to `out/`. `g-chrome.mjs` draws the header, the tab bar and both phones (iPhone 402 × 874 pt, Android 412 × 915 dp); `content.mjs` the screens under them; `notes.mjs` the notes the boards share.
Build a board: `pnpm exec node docs/design/checks/ds-13/b01.mjs` (Google Chrome at the macOS path, or `CHROME`). Build all: `for b in docs/design/checks/ds-13/b*.mjs; do pnpm exec node "$b"; done`.
Look at a board: `OUT=$PWD/docs/design/checks/ds-13/out sh docs/design/checks/ds-04/shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]`.
Contrast of every pair the bars use, in the four themes: `pnpm exec node docs/design/checks/ds-13/contrast.mjs` (exits non-zero on a failure; the last run is `contrast.txt`).
Only the `.json` measurements and `out/canvas.json` are committed.

## Publish to the canvas

As DS-04's README, with this folder's `canvas.mjs` (page "Header and tab bar (DS-13)", keys `ds13-*` only): `get_artifact`, `read_file project/canvas.json` into `out/canvas-base.json` right before publishing, `pnpm exec node docs/design/checks/ds-13/canvas.mjs docs/design/checks/ds-13/out/canvas-base.json`, then `publish_files` with only `project/ds13-*.dc.html` and `project/canvas.json`, `mode` omitted, `shared_live` `org`, `artifact_title` "Daily quiz app design canvas". On a version conflict, re-read and redo. Never touch another ticket's files.

# DS-04 board generator

Build a board: `pnpm exec node docs/design/checks/ds-04/b01.mjs` (needs Google Chrome at the macOS path, or set `CHROME` to its binary; reads `docs/design/tokens.json`, writes `out/<board>.dc.html`, its `.json` measurements and an `out/_probe-<board>` page, and prints layout issues).
Build all boards: `for b in docs/design/checks/ds-04/b*.mjs; do pnpm exec node "$b"; done`. `g-*.mjs` hold each board group's helpers (`g-today`, `g-frame`, `g-choice`, `g-media`, `g-ordering`, `g-results`, `g-review`).
Only the `.json` measurements and `out/canvas.json` are committed; the `.dc.html` boards are rebuilt before a publish.
Look at a board: `shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]` screenshots `out/_probe-<board-file>`, so build the board first; it writes `out/shot-<board>-<y>.png`.

## Publish to the canvas

The canvas is the artifact `cc59c603-b2df-402a-a1de-7ba1e824dbed` ("Daily quiz app design canvas", https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6), shared with the org. With the claude-artifacts tools, in order:

1. Build all boards (above).
2. `get_artifact` on the slug: note the live version.
3. `read_file` `project/canvas.json` and save it as `out/canvas-base.json`.
4. `pnpm exec node docs/design/checks/ds-04/canvas.mjs docs/design/checks/ds-04/out/canvas-base.json` writes `out/canvas.json` with the page "Core loop (DS-04)".
5. `publish_files` with only `project/ds04-*.dc.html` (from `out/`) and `project/canvas.json`; slug as above, `base_version` the live version, `shared_live` `org`, `artifact_title` "Daily quiz app design canvas", `mode` omitted so the canvas's other files stay.

## Checks

Check the done-when: `pnpm exec node docs/design/checks/ds-04/states.mjs` prints the §10.2 state × type table from `out/*.json`; `--check docs/design/ds-04-core-loop.md` also fails if the record's table differs, a cell is empty, a row lacks a light and a dark frame, or a board has a layout issue.
Copy: every string drawn has a key in `copy.tsv` (key, string, forms, frames), sorted by key.

# DS-04 board generator

Build a board: `pnpm exec node docs/design/checks/ds-04/b01.mjs` (needs Google Chrome; reads `docs/design/tokens.json`, writes `out/<board>.dc.html` and its `.json` measurements, and prints layout issues).
Build the index: save the canvas's current `project/canvas.json` as `out/canvas-base.json`, then `pnpm exec node docs/design/checks/ds-04/canvas.mjs docs/design/checks/ds-04/out/canvas-base.json` writes `out/canvas.json` with the page "Core loop (DS-04)".
Publish `out/ds04-*.dc.html` and `out/canvas.json` to the canvas under `project/`; look at a board with `shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]`.
Build all boards: `for b in docs/design/checks/ds-04/b*.mjs; do pnpm exec node "$b"; done`. `g-*.mjs` hold each board group's helpers (`g-today`, `g-frame`, `g-choice`, `g-media`, `g-ordering`, `g-results`, `g-review`).
Check the done-when: `pnpm exec node docs/design/checks/ds-04/states.mjs` prints the §10.2 state × type table from `out/*.json`; `--check docs/design/ds-04-core-loop.md` also fails if the record's table differs, a cell is empty, a row lacks a light and a dark frame, or a board has a layout issue.
Copy: every string drawn has a key in `copy.tsv` (key, string, forms, frames), sorted by key.

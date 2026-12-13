# DS-04 board generator

Build a board: `pnpm exec node docs/design/checks/ds-04/b01.mjs` (needs Google Chrome; reads `docs/design/tokens.json`, writes `out/<board>.dc.html` and its `.json` measurements, and prints layout issues).
Build the index: save the canvas's current `project/canvas.json` as `out/canvas-base.json`, then `pnpm exec node docs/design/checks/ds-04/canvas.mjs docs/design/checks/ds-04/out/canvas-base.json` writes `out/canvas.json` with the page "Core loop (DS-04)".
Publish `out/*.dc.html` and `out/canvas.json` to the canvas under `project/`; look at a board with `shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]`.

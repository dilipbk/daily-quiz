# DS-06 board generator

Imports DS-04's lib (`../ds-04/lib.mjs`) with `board({ out, label })`; `g-explore.mjs` holds the Explore parts and the shared condition rows.
Build a board: `pnpm exec node docs/design/checks/ds-06/b01.mjs`; all: `for b in docs/design/checks/ds-06/b*.mjs; do pnpm exec node "$b"; done`. Needs Google Chrome (or `CHROME`); writes `out/<board>.dc.html`, its `.json` measurements and `out/_probe-<board>`, and prints layout issues. Only the `.json` and `out/canvas.json` are committed.
Look at a board: `OUT=$PWD/docs/design/checks/ds-06/out sh docs/design/checks/ds-04/shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]`.
Check the done-when: `pnpm exec node docs/design/checks/ds-06/states.mjs --check docs/design/ds-06-explore.md`.
Publish: as DS-04's README, with `canvas.mjs` here (page "Explore (DS-06)") and only `project/ds06-*.dc.html` plus `project/canvas.json`.

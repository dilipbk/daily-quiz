# DS-06 handover (build run stopped at the token limit)

## Done (branch `design/DS-06-explore-screens`)

- `9fee9f6` adds the `out` and `label` options to DS-04's `board()` and `OUT` to `shot.sh`. With the defaults, DS-04's measurements are byte-identical. DS-07 has been told.
- `569bca9` adds 12 boards in 18 files, 207 frames, in `docs/design/checks/ds-06/`. Every board builds with 0 layout issues and is under 8000 px. `states.mjs --check docs/design/ds-06-explore.md` passes.
- `51bcc3d` adds the record `docs/design/ds-06-explore.md`, ADR 0116 (Proposed) with its register row, the PLAY-01 amendment with an Appendix D 1.7 draft row, and the generator's `README.md` and `canvas.mjs`.

## Left

1. **Publish to the canvas** `cc59c603-b2df-402a-a1de-7ba1e824dbed`. The live version at the stop was `1797270103-d704`. Nothing from DS-06 is published, and no `ds06-*` file is on the canvas.
   1. `read_file` `SKILL.md`, since the canvas type asks for it before any `canvas.json` change.
   2. Build all boards: `for b in docs/design/checks/ds-06/b*.mjs; do pnpm exec node "$b"; done`.
   3. `get_artifact`, then `read_file` `project/canvas.json`. Save it as `docs/design/checks/ds-06/out/canvas-base.json`.
   4. Run `pnpm exec node docs/design/checks/ds-06/canvas.mjs docs/design/checks/ds-06/out/canvas-base.json`. It adds the page "Explore (DS-06)".
   5. Call `publish_files` with only the 18 `project/ds06-*.dc.html` files (from `out/`) and `project/canvas.json`. Set `base_version` to the live version, `shared_live` to `org` and `artifact_title` to "Daily quiz app design canvas", and leave `mode` out.
   6. On a conflict, re-read `canvas.json`, re-run step 4 and publish again.
   7. Commit `out/canvas.json`.
2. Write `copy.tsv` (key, string, forms, frames) for DS-06's strings. The record §8 lists it as not done.
3. Run the remaining skill passes: `impeccable`, `frontend-design`, `design-taste-frontend`, `expo-native-ui` and `design:accessibility-review`. The boards had a layout self-check and a visual look only.

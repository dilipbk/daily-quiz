# DS-06 handover (finish run stopped before the canvas publish, at the token limit)

## Done (branch `design/DS-06-explore-screens`)

- Earlier runs: the 12 boards in 18 files and 207 frames, the record, ADR 0116 (Proposed), the PLAY-01 amendment.
- This run (`4a8da68`): boards 3 and 9 looked at in screenshots, with fixes on board 9. Also an accessibility pass (by hand, with a headless-Chrome audit of names, targets and contrast), an `impeccable` critique and an `expo-native-ui` check, all with fixes. `copy.tsv` (129 keys) is written and record sections 5 to 8 are updated. `states.mjs --check` passes and every board has 0 layout issues.

## Left

1. **Publish to the canvas** `cc59c603-b2df-402a-a1de-7ba1e824dbed` ("Daily quiz app design canvas", read `org`). The live version at the stop was `1797270103-d704`. No `ds06-*` file is on the canvas yet, and no `ds07-*` file was there either.
   1. `read_file` `SKILL.md` (the canvas type asks for it before any `canvas.json` change). Its first 60 lines give the `canvas.json` shape: keep every key and entry you do not change.
   2. Build all boards. `out/*.dc.html` is not committed. Run `for b in docs/design/checks/ds-06/b*.mjs; do pnpm exec node "$b"; done`.
   3. Call `get_artifact`, then `read_file` `project/canvas.json`. Save it as `docs/design/checks/ds-06/out/canvas-base.json`.
   4. Run `pnpm exec node docs/design/checks/ds-06/canvas.mjs docs/design/checks/ds-06/out/canvas-base.json`. It adds the page "Explore (DS-06)".
   5. Call `publish_files` with only the 18 `project/ds06-*.dc.html` files (from `out/`) and `project/canvas.json`. Set `base_version` to the live version, `shared_live` to `org` and `artifact_title` to "Daily quiz app design canvas". Leave `mode` out.
   6. On a conflict (DS-07 publishes to the same canvas), re-read `canvas.json`, re-run step 4 and publish again.
   7. Call `list_files`. Confirm that all 18 `ds06-*` files are there, that `canvas.json` has the page, and that no `ds04-*`, `ds05-*` or `ds07-*` sha256 changed. For example, `ds04-01-today-available.dc.html` was `30e25897…` and `ds05-15-delete-account-outcomes.dc.html` was `66af9cef…`.
   8. Commit `out/canvas.json`, delete this file, commit and push. Use `git push origin HEAD:refs/heads/design/DS-06-explore-screens`.
2. Report to the PM. The pass findings and fixes are in record §6, and the open points are in §7.

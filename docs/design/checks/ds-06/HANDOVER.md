# DS-06 handover: publish fix round 1 to the canvas

## Done (branch `design/DS-06-explore-screens`)

- Fix round 1 answers all 24 critique findings (`docs/design/ds-06-critique.md` §6) and the PM's chevron ruling. The boards are rebuilt as 19 files and 208 frames with 0 layout issues, and `states.mjs --check` passes.
- Board 1 is now split into `ds06-01-explore-home-1.dc.html` and `ds06-01-explore-home-2.dc.html`. The old `ds06-01-explore-home.dc.html` is still on the canvas and must be removed (step 5).

## Left: publish (the owner's or PM's call; this run did not publish)

1. **Publish to the canvas** `cc59c603-b2df-402a-a1de-7ba1e824dbed` ("Daily quiz app design canvas", read `org`). The last DS-06 publish left the live version at `1797271943-5fcc`. DS-07 may have published since then, so use what `get_artifact` returns.
   1. `read_file` `SKILL.md` (the canvas type asks for it before any `canvas.json` change). Its first 60 lines give the `canvas.json` shape: keep every key and entry you do not change.
   2. Build all boards. `out/*.dc.html` is not committed. Run `for b in docs/design/checks/ds-06/b*.mjs; do pnpm exec node "$b"; done`.
   3. Call `get_artifact`, then `read_file` `project/canvas.json`. Save it as `docs/design/checks/ds-06/out/canvas-base.json`.
   4. Run `pnpm exec node docs/design/checks/ds-06/canvas.mjs docs/design/checks/ds-06/out/canvas-base.json`. It replaces every `ds06-*` board entry on the page "Explore (DS-06)" and should print `boards on page: 19 frames: 208`.
   5. Call `publish_files` with only the 19 `project/ds06-*.dc.html` files (from `out/`) and `project/canvas.json`, plus `remove: ["project/ds06-01-explore-home.dc.html"]`. Set `base_version` to the live version, `shared_live` to `org` and `artifact_title` to "Daily quiz app design canvas". Leave `mode` out.
   6. On a conflict (DS-07 publishes to the same canvas), re-read `canvas.json`, re-run step 4 and publish again.
   7. Call `list_files`. Confirm that all 19 `ds06-*` files are there, that `ds06-01-explore-home.dc.html` is gone, that `canvas.json` has the page, and that no `ds04-*`, `ds05-*` or `ds07-*` sha256 changed. Compare with a `list_files` taken before step 5. At `c78e820`, `ds04-01-today-available.dc.html` was `30e25897…` and `ds05-15-delete-account-outcomes.dc.html` was `66af9cef…`.
   8. Commit `out/canvas.json`, delete this file, commit and push. Use `git push origin HEAD:refs/heads/design/DS-06-explore-screens`.
2. Report to the PM.

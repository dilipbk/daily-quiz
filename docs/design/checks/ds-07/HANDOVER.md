# DS-07: handover for the canvas publish

Everything but the canvas publish is done on `design/DS-07-compete-profile-settings`: 20 boards in 29 files and 318 frames, the record, `copy.tsv`, ADR 0117 (Proposed) and spec 1.7. The finish run's passes and fixes are in the record's §6, and its open points are in §7. Nothing is on the canvas yet. This run is mechanical: change no board.

## Publish

The canvas is `cc59c603-b2df-402a-a1de-7ba1e824dbed`, "Daily quiz app design canvas", read `org`. DS-04's, DS-05's and DS-06's files are on it, so never touch a file that isn't `ds07-*` or `project/canvas.json`.

1. Call `read_file` on the canvas for `SKILL.md`. The canvas type asks for it before any `canvas.json` change. Its first 60 lines give the `canvas.json` shape: keep every key and entry you don't change.
2. Build all boards, because `out/*.dc.html` isn't committed. From the repository root, run `for b in docs/design/checks/ds-07/b*.mjs; do pnpm exec node "$b"; done`. Each of the 29 files must print `0 issues`. Then run `pnpm exec node docs/design/checks/ds-07/states.mjs --check docs/design/ds-07-compete-profile-settings.md`; it must exit 0.
3. Call `get_artifact` and note the live version. Call `list_files` and save the sha256 of every `ds04-*`, `ds05-*` and `ds06-*` file for step 8.
4. Call `read_file` for `project/canvas.json`, right before publishing, and save it unchanged as `docs/design/checks/ds-07/out/canvas-base.json`.
5. Run `pnpm exec node docs/design/checks/ds-07/canvas.mjs docs/design/checks/ds-07/out/canvas-base.json`. It prints `boards on page: 29 frames: 318` and writes `out/canvas.json` with the page "Compete, profile and settings (DS-07)".
6. Call `publish_files` with exactly 30 files, each from `docs/design/checks/ds-07/out/`:
   - the 29 `ds07-*.dc.html` files, each with `as` set to `project/<file name>`;
   - `out/canvas.json` with `as` set to `project/canvas.json`.

   Set `slug` to the canvas, `base_version` to the live version from step 3, `shared_live` to `org` and `artifact_title` to "Daily quiz app design canvas". Leave `mode` out, so every other file stays.
7. On a version conflict, someone else published in between. Go back to step 3 (re-read the live version and `project/canvas.json`), re-run step 5 and publish again.
8. Call `list_files` again and check three things:
   - all 29 `project/ds07-*.dc.html` files are there;
   - `project/canvas.json` has the DS-07 page;
   - no `ds04-*`, `ds05-*` or `ds06-*` sha256 differs from step 3.

   If one does differ, stop and report it. Don't try to repair it.
9. Commit `docs/design/checks/ds-07/out/canvas.json` and delete this file in the same commit. Push with `git push origin HEAD:refs/heads/design/DS-07-compete-profile-settings`.

## After the publish

Report to the PM. Still open for the PM: the independent critique (standards §6), `pnpm verify` on the branch, the PR, and the fold-in.

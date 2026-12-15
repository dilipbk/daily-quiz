# DS-07: handover for the canvas publish after fix round 2

Fix round 2 is done on `design/DS-07-compete-profile-settings`: part A (boards 1 to 8) and part B (boards 9 to 20). There are 20 boards in 33 files and 370 frames, with the same 33 file names as the last publish. The record, `copy.tsv` and both round-2 critiques (each with its Response section) are updated. Spec and ADR 0117 are unchanged. The canvas still shows the boards from fix round 1. This run is mechanical: change no board.

## Publish

The canvas is `cc59c603-b2df-402a-a1de-7ba1e824dbed`, "Daily quiz app design canvas", read `org`. The last version seen was `1797277257-478b`. Always re-read the live version. DS-04's, DS-05's and DS-06's files are on the canvas, so never touch a file that isn't `ds07-*` or `project/canvas.json`.

1. Call `read_file` on the canvas for `SKILL.md`. The canvas type asks for it before any `canvas.json` change. Its first 60 lines give the `canvas.json` shape: keep every key and entry you don't change.
2. Build all boards, because `out/*.dc.html` isn't committed. From the repository root, run `for b in docs/design/checks/ds-07/b*.mjs; do pnpm exec node "$b"; done`. Each of the 33 files must print `0 issues`. If Chrome exits with status 2 or is killed on a board, run that board again. Then run `pnpm exec node docs/design/checks/ds-07/states.mjs --check docs/design/ds-07-compete-profile-settings.md`. It must print `33 files, 370 frames` and exit 0.
3. Call `get_artifact` and note the live version. Call `list_files` and do two things:
   - save the sha256 of every `ds04-*`, `ds05-*` and `ds06-*` file for step 8;
   - list every `project/ds07-*.dc.html` on the canvas that is not one of the 33 files built in step 2. This list is the `remove` list for step 6. Expect it to be empty, because the file names didn't change. If it isn't empty, remove those files in step 6.
4. Call `read_file` for `project/canvas.json`, right before publishing, and save it unchanged as `docs/design/checks/ds-07/out/canvas-base.json`.
5. Run `pnpm exec node docs/design/checks/ds-07/canvas.mjs docs/design/checks/ds-07/out/canvas-base.json`. It prints `boards on page: 33 frames: 370` and writes `out/canvas.json`. It drops every old `ds07-*` board entry and adds the 33 built ones.
6. Call `publish_files` with exactly 34 files, each from `docs/design/checks/ds-07/out/`:
   - the 33 `ds07-*.dc.html` files, each with `as` set to `project/<file name>`;
   - `out/canvas.json` with `as` set to `project/canvas.json`.

   Set the other fields as follows:
   - `remove`: the list from step 3, or leave it out if the list is empty;
   - `slug`: the canvas;
   - `base_version`: the live version from step 3;
   - `shared_live`: `org`;
   - `artifact_title`: "Daily quiz app design canvas".

   Leave `mode` out, so every other file stays.
7. If the publish fails with a version conflict, someone else published in between. Go back to step 3: re-read the live version, the file list and `project/canvas.json`. Then run step 5 again and publish again.
8. Call `list_files` again and check four things:
   - all 33 built `project/ds07-*.dc.html` files are there;
   - no file from the step 3 `remove` list is there;
   - `project/canvas.json` has the DS-07 page with 33 boards;
   - no `ds04-*`, `ds05-*` or `ds06-*` sha256 differs from step 3.

   If one does differ, stop and report it. Don't try to repair it.
9. Commit `docs/design/checks/ds-07/out/canvas.json` and delete this file in the same commit. Push with `git push origin HEAD:refs/heads/design/DS-07-compete-profile-settings`.

## After the publish

Report to the PM. Still open for the PM:
- a round-3 critique, or acceptance of the round-2 Responses;
- the independent reviewer;
- the PR (`Closes #53`);
- the fold-in: accept ADR 0117, the roadmap row and the traceability rows.

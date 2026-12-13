# DS-04 handover (2026-12-13, after fix round 2, part 1)

Round 2 stopped at the context limit. DS-04 is **not done**. Delete this file in the commit that closes the critique.

## State

- **Branch** `design/DS-04-core-loop-screens`. Every board rebuilds: 34 files, 470 frames, 0 probe issues; `states.mjs --check docs/design/ds-04-core-loop.md` passes.
- **Canvas** is still the first pass, version `1797165848-fa01`. Nothing from either fix round is published. `ds04-17-results-2b.dc.html` is a new file for the canvas: read the type's `SKILL.md` before the save.
- **Owner rulings applied.** Finding 3, option C: largest-text question frames are one page that scrolls, with no timer (Relaxed by default); the held zone is gone from `lib.mjs`. Finding 1, option A: `yourTurn` in `g-today.mjs` draws the one-line title row at the largest text. Both, and the q12 ruling, are in ADR 0115 (Proposed), with spec §9.1, §9.2 and Appendix D amended and the register row added. The wording went through `mattpocock-skills:domain-modeling`.
- **Critique** `docs/design/ds-04-critique.md`: the answer column is current. Open: the rest of 15 (Motion notes that read “As …”) and minor 22 (clamp the explanation only when the open card would not fit).
- **Record** `docs/design/ds-04-core-loop.md`: only the §10.2 state table is current. The index, the frame counts (now 34 files, 470 frames), the high-contrast sentence, §4.1 row 12, §4.4, §6 and §7 are stale.

## Looked at in round 2 (screenshots)

1.1a, 1.1d, 2.2d, 2.4a, 2.4b, 4.1a, 4.1d, 8.1a, 8.1c, 8.1d, 10.1d, 12.1a, 12.1d, 15.4a, 15.4b, 15.4d, 17.10d, 17.20a, 17.20c, 17.20d, 17.21a. Nothing else.

## Still to do, in order

1. Finding 15’s rest and minor 22. An open row for “Your turn” at the largest text (the title row opened) is not drawn; 1.1’s description says what a tap does.
2. Stale text: notes that cite a largest-text frame as “c” on rows 5.3, 6.1, 8.5, 12.11, 15.1; `copy.tsv`’s frames column for rows whose letters moved; 8.5’s and 10.1’s notes on the largest text (check they say one page, no timer); 11.1’s note on the largest text; board 16’s line that the largest text is drawn on boards 8 to 12; 1.3’s “8 dp apart” (measured: 8 dp, 147 to 155).
3. Look at the rest: 8.5d, 8.9d, 9.1d, 10.6d, 11.1d, 12.6 to 12.8 (the dimmed Check answer), 12.7d, 12.8d, the largest-text frames of boards 7, 14 and 16, every new high-contrast frame, 16.5 and 16.6, board 3, 1.3, the explaining card on 7 to 9, 13.4 largest text, 17.5, 17.6, 17.11.
4. Update the record (index, counts, §4, §6, §7, “For the PM’s fold-in”: ADR 0115 to accept; the spec’s version line is the PM’s).
5. Publish (below), then the second critique by a fresh subagent on Fable, briefed as §1 of the critique file with the new canvas version and file count; record it as round 2; fix or answer every finding.
6. `mattpocock-skills:research` for the TalkBack custom-actions fact on board 12 (still from memory). `mattpocock-skills:code-review`, `pnpm verify`, `mattpocock-skills:pr`, the pull request (`Closes #50`), `superpowers:verification-before-completion`.

## Publishing

Before each save: `get_artifact`; `shared_live` its `read` value (`org`); `artifact_title` "Daily quiz app design canvas"; `base_version` the live version. Read the live `project/canvas.json` (`read_file` with `paths` saves it to disk), save it as `out/canvas-base.json`, run `canvas.mjs`. `publish_files`, mode left out, DS-04's files only.

## Tooling notes

- One board build failed once in 40 runs with a headless Chrome error from `execFileSync` and passed on five reruns (`mattpocock-skills:diagnosing-bugs`: no red loop could be built). Proposed DX ticket: one retry in `lib.mjs` `board`.
- A frame viewer that crops frames by id and prints target positions was used from the scratchpad and is not in the repo; `shot.sh` needs coordinates. Proposed DX ticket: add it.

## Skills in this round

Loaded: `impeccable:impeccable` (its `context` command found no target for a canvas generator), `frontend-design:frontend-design`, `design-taste-frontend`, `expo:expo-native-ui`, `mattpocock-skills:diagnosing-bugs`, `mattpocock-skills:domain-modeling`. Not run: `mattpocock-skills:research`, `code-review`, `pr`, `superpowers:verification-before-completion`, `pnpm verify`. `design:*` skills are not installed.

# DS-04 handover (2026-12-13, after fix round 1)

The fix round stopped at the context limit. DS-04 is **not done**. Delete this file in the commit that closes the critique.

## State

- **Branch** `design/DS-04-core-loop-screens`. The generator is fixed for most findings and every board rebuilds: 34 files, 463 frames, 0 probe issues; `states.mjs --check docs/design/ds-04-core-loop.md` passes.
- **Canvas** is still the first pass, version `1797165848-fa01`. Nothing from this round is published. A new file exists: `ds04-17-results-2b.dc.html`.
- **Critique** `docs/design/ds-04-critique.md`: the answer column is filled. Open: 6, 7, 17 and minors 20 to 22. Fixed in part: 3, 4, 15, 19.
- **Record** `docs/design/ds-04-core-loop.md`: only the §10.2 state table is current. The index (files, sizes, frame lists), frame counts, the high-contrast sentence and §7 are stale.
- **No frame was looked at in this round.** Changes were checked by the probe and by measuring targets in headless Chrome only.

## NEEDS GRILLING (for the PM)

1. **Answers at the largest text (finding 3).** Drawn: the answer zone is held at the bottom, takes what it needs up to 514 dp (the question keeps 200 dp), and scrolls inside itself past that. Short text answers fit. `image_choice` (1544 dp of tiles), `ordering` (725 dp) and long text answers (988 dp) do not.
   - A. As drawn: two scrolling regions; the first answer is always on the first screen. Keeps DS-03 8.2. A player scrolls a 514 dp window under a clock.
   - B. `image_choice` rows with a small picture (about 112 dp wide) beside the label: all four on the first screen. Changes DS-03 8.2; pictures are small for a low-vision player.
   - C. One page that scrolls, with Untimed as the default at accessibility text sizes. Needs §9.2 amended.
2. **Today at the largest text after the reorder (finding 1).** With “Your turn” above the card (§9.1), the daily card’s primary starts at 1092 dp on 1.1d and 1026 dp on 2.2d: rule 1.3 fails.
   - A. At accessibility sizes “Your turn” collapses to its title row above the card. Keeps §9.1’s order; hides the challenge’s detail.
   - B. At accessibility sizes the daily card goes first. Needs §9.1 amended for those sizes.
   - C. Accept the scroll and change rule 1.3 for Today. The primary is one screen down for these players.

## Still to do, in order

1. Findings 6 (draw DS-05 10.1’s card in 17.20, default and largest text), 7 (the 00:00 alert on board 15 and Today’s in-progress card after 00:00, owner ruling q14), 17 (“Check answer” in `locked` and `revealing`, one behaviour on boards 11 and 12), the rest of 15 and 19, minors.
2. Text that went stale: notes that cite a largest-text frame as “c” on rows 5.3, 6.1, 8.5, 12.11, 15.1; `copy.tsv`’s frames column; notes that say “nothing is pinned” (b08); board 3’s streak chip and notes (12 or 13); 1.3’s “8 dp apart” (measure it).
3. Look at every changed board, above all: the held largest-text frames (8.1d, 8.5d, 8.9d, 9.1d, 10.1d, 10.6d, 12.1d, 12.7d, 12.8d, and those of boards 7, 11, 14 to 16 built on the same screens), the new high-contrast frames, 16.5 and 16.6 (now 864 wide figures), 17.10d, the explaining card on 7 to 9, Today 1 to 6. Also the rows the first session never looked at: 13.4 largest text, 17.5, 17.6, 17.11.
4. Update the record (index, counts, §7, “For the PM’s fold-in”: the q12 ruling needs an ADR or a spec line).
5. Publish (below), then the second critique by a fresh subagent on Fable, briefed as §1 of the critique file; record it as round 2.
6. `mattpocock-skills:research` for the TalkBack custom-actions fact on board 12 (still from memory). `mattpocock-skills:code-review`, `pnpm verify`, `mattpocock-skills:pr`, the pull request (`Closes #50`), `superpowers:verification-before-completion`.

## Publishing

Before each save: `get_artifact`; `shared_live` its `read` value (`org`); `artifact_title` "Daily quiz app design canvas"; `base_version` the live version. Read the live `project/canvas.json`, save it as `out/canvas-base.json`, run `canvas.mjs`. `publish_files`, mode left out, DS-04's files only.

## Skills in this round

None loaded: the round went to the generator. `impeccable:impeccable`, `frontend-design:frontend-design`, `design-taste-frontend`, `expo:expo-native-ui`, `mattpocock-skills:research`, `code-review`, `pr` and `superpowers:verification-before-completion` have not run. `design:*` skills are not installed. `pnpm verify` has not run.

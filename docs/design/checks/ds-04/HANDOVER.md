# DS-04 handover (2026-12-13)

The session stopped at the context limit the brief set, after the first critique and before the fix round. DS-04 is **not done**: the critique has 15 open blockers. Delete this file in the commit that closes them.

## State

- **Branch** `design/DS-04-core-loop-screens`. All 19 boards are built: 33 files, 376 frames, 0 probe issues. `pnpm exec node docs/design/checks/ds-04/states.mjs --check docs/design/ds-04-core-loop.md` exits 0.
- **Canvas** `cc59c603-b2df-402a-a1de-7ba1e824dbed`, page "Core loop (DS-04)", version `1797165848-fa01`, shared `org`. These are **first-pass boards with open blockers**. Do not pass them to the owner.
- **Record** `docs/design/ds-04-core-loop.md`: complete for the first pass. Its index, frame counts, state table and §7 go stale as soon as a board changes.
- **Critique** `docs/design/ds-04-critique.md`: first pass, 15 blockers, 4 majors, 3 minors. The "Designer's answer" column is empty.
- **Copy** `copy.tsv`: 286 keys.
- No pull request is open. ADR 0115 is unused.

## Findings: what to do with each

Checked against the spec in this session; the rest is my triage, not yet verified.

| # | Finding | Action |
|---|---|---|
| 1 | Today draws the Global Daily card above "Your turn" | **Fix.** Spec §9.1 lists "Your turn" as item 2 and the daily card as item 3. The plan's sentence had the order wrong and no ruling covers it. Boards 1 to 5; `b01.mjs` intro and notes too. DS-03 10.1 still gives the daily card Today's one primary. |
| 2 | Answer zone 45%, 24%, 44%, 49%; no A to D letters | **Answer.** PM ruling on plan question 12 (2026-12-13). Say the measured 45% plainly; the ruling said "about 50%". The critic notes the ruling is in no ADR or spec line: list that for the PM's fold-in. |
| 3 | At largest text the answers leave the first screen (8.1d, 8.5c, 10.1d, 12.1d) | **Fix.** §9.2 pins the answers; DS-03 8.3 says the question "scrolls above the answers". Read DS-03 8.1 to 8.3 at accessibility sizes before choosing the layout. `image_choice` is one tile to a row at that size (DS-03 8.2), so four tiles cannot all pin: that part is a designer decision to flag. |
| 4 | 4.1d: the primary starts at 1453 dp | **Fix.** Finding 1's reorder moves "Your turn" up; measure again after it. |
| 5 | 17.10 has no largest-text frame | **Fix.** Add it. |
| 6 | 17.20 is a dashed placeholder inside the phone | **Fix.** Draw DS-05 10.1's save-progress card. |
| 7 | The daily left unfinished at 00:00 is only described | **Fix.** Draw the alert variant on board 15 and Today's card after 00:00, to owner ruling q14. |
| 8 | Rows with correct, incorrect or category colour lack a high-contrast frame | **Fix.** Rule 1.2 is explicit; the plan's variant table gave fewer than it asks. Add `HC` to those rows. Rows with custom `frames:` need it by hand. |
| 9 | 1.3: "Change name" and "Keep this name" touch | **Fix** in `b01.mjs` / `g-today.mjs`. |
| 10 | Results: "Challenge a friend" 4 dp under its neighbours | **Fix** to 12 (DS-03 14.2). |
| 11 | Source links are 16 dp high | **Fix** in `lib.mjs` `explanation()`: a 48 dp row that clears "Report a problem". |
| 12 | "Streak: 1 days." | **Fix** in `lib.mjs` `streakChip()`. |
| 13 | 3.2, 5.4: the note's banner text differs from the drawn one | **Fix** the notes. |
| 14 | Shadow is not the `float` token; off-scale spacing on 17.1a, 17.16a, 13.1a, 19.4a | **Fix** with tokens. |
| 15 | Motion notes on boards 1, 3, 4, 5 lack a trigger | **Fix** the notes. |
| 16 to 19 | Majors: warning pulse differs (8.2, 12.5); "Check answer" in `locked` and `revealing` differs (11, 12); explanation card at top on 7 to 9, at bottom on 10 to 12; streak 12 after play on boards 3 and 4 against 13 on 17 and 19 | **Fix** to one behaviour each. Board 8 is the canonical session board. `dailyCard` completed defaults to "12 days in a row" in `lib.mjs`. |

The record's §7 lists six contradictions between boards; several are the same as findings 16 to 19.

## Order of work

1. `lib.mjs` fixes first (11, 12, the streak default), by one session, because every board imports it.
2. Board fixes by group. Groups share nothing but `lib.mjs`: today `b01` to `b06` and `g-today`; session frame `b07`, `b14` to `b16` and `g-frame`; choice `b08`, `b09` and `g-choice`; media `b10`, `b11` and `g-media`; ordering `b12`, `b13` and `g-ordering`; results `b17` and `g-results`; review `b18`, `b19` and `g-review`. `g-frame` imports from `g-choice`.
3. Rebuild all: `for f in docs/design/checks/ds-04/b*.mjs; do pnpm exec node $f; done`, then `states.mjs`.
4. Fill the critique's answer column: fixed with the frame id, or answered with the evidence.
5. Republish (below), then a second critique of the changed boards by a fresh subagent on Fable, briefed as §1 of the critique file.
6. Update the record, then `mattpocock-skills:code-review`, `mattpocock-skills:pr`, `superpowers:verification-before-completion`, `pnpm verify`, the pull request (`Closes #50`).

## Publishing

Before each save: `get_artifact`; `shared_live` its `read` value (`org`); `artifact_title` "Daily quiz app design canvas"; `base_version` the live version. `publish_files`, mode left out.

The index: if the live version is still `1797165848-fa01`, the live `project/canvas.json` is this session's `out/canvas.json`, so it can serve as the base for `canvas.mjs`. If the version has moved, read `project/canvas.json` again. Confirm a saved base against the live file by sha256 from `list_files`; the live file before this ticket was written as Python `json.dumps` writes it. This session's publish rewrote the index minified: every byte changed, no other ticket's entry did.

## Not verified, and what was skipped

- Rows no builder looked at: the three largest-text frames of 13.4; 8.5 after its text was lengthened; 17.5 and 17.6; the light and dark frames of 17.11 after its milestone mark changed.
- After the `lib.mjs` fixes (answer gap 12, explanation clamp 2 lines, the header's label) every board was rebuilt with 0 probe issues, but only parts of 8-3, 10-2 and 12-2 were looked at again.
- Target sizes on boards 10 and 11 are computed, not measured. Board 17's pinned position is calculated, not measured.
- The TalkBack custom-actions fact on board 12 is from memory; `mattpocock-skills:research` was not run.
- Skills: `design:accessibility-review`, `design:ux-copy`, `design:design-handoff` and `design:design-critique` are missing from the session. `design-taste-frontend` was not loaded. `impeccable:impeccable`, `frontend-design:frontend-design` and `expo:expo-native-ui` were loaded; impeccable's context step was not run. `mattpocock-skills:code-review`, `pr` and `superpowers:verification-before-completion` have not run. `pnpm verify` has not run.
- The first publish called `get_artifact` at the start of the session, not directly before the save. The version was confirmed by `read_file` just before, and the save applied over `1797132521-8884`.
- Critic exports (sources, PNGs, screen index) were in a session scratchpad and are gone with it; rebuild them from `out/`.

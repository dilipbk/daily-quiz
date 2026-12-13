# DS-04 record fragment: review and share (boards 18, 19)

Generator: `b18.mjs`, `b19.mjs`, helpers in `g-review.mjs`. Copy: `copy-review.tsv`. Both boards build with 0 layout issues.

## Index

| Board | File(s) | Frames | States drawn | Requirement IDs |
|---|---|---|---|---|
| 18 Review answers | `ds04-18-review-1.dc.html` (2244 × 5100), `ds04-18-review-2.dc.html` (3148 × 4851) | 21 | 18.1 default, top of the list (L D HC AX); 18.2 incorrect `image_choice` and `type_answer` accepted by alias (L D HC AX); 18.3 `ordering` correct, with `single_choice` (L D HC); 18.4 `ordering` out of place and a timed-out question (L D HC, two frames each); 18.5 end of the list, "Play again for practice" (L D); 18.6 every answer correct (L D). `true_false` is on 18.1 | RES-03, RES-02, DLY-03, PLAY-02, PLAY-05, A11Y-01, A11Y-03, A11Y-05, A11Y-10 |
| 19 Share | `ds04-19-share.dc.html` (2696 × 7646) | 19 | 19.1 share step, Global Daily (L D HC AX); 19.2 Daily 5 (L D); 19.3 picture not ready (L D) and could not be made (L D); 19.4 system share sheet stand-in (L D); 19.5 offline (L D); 19.6 the image: 8 portrait (L D HC), 5 square (L D) | DLY-05, RES-02, RES-05, OFF-06, A11Y-01, A11Y-03, A11Y-05, L10N-09 |

n/a, written on the boards: loading, empty and slow for the review (the content is on the phone; a review exists only for a finished session); loading and empty for share.

## Decisions

1. **The review has no primary action.** It is a reading screen. "Play again for practice" is a secondary button at the end of the list, with its terms in one line under it (no XP, no change to today's score or streak; DLY-03). Design standards 1.7 allows a state with no primary.
2. **Nothing is collapsed in the review.** The session's ExplanationPanel clamps to keep "Next question" close; the review has no next step to protect, so every explanation is open.
3. **One list per answer.** A correct answer is one row ("Your answer"). An incorrect one adds "Correct answer" under it. An `ordering` answer out of place is still one list: each wrong row says "Belongs at N". The session's reveal (board 12) shows the right order as a second step; the review does not repeat it.
4. **"No answer" is not an option row.** A timed-out question shows a dashed row with the words "No answer" and no choice mark, so it cannot be read as a fifth option. It uses AnswerButton's disabled tokens. The panel says "Time's up", with no blame (owner ruling 2026-12-13, plan question 8).
5. **Each question is a heading that carries its result** ("Question 3 of 8, Geography. Incorrect. …"), so a screen-reader user can move by heading and hears the result once. The panel's own result line is hidden from the reader in the review.
6. **The summary opens the list**: the score, the result grid and one line naming the questions to look at ("Questions 3 and 7 were incorrect."). No filter and no "jump to" control: not in the spec.
7. **An accepted alias or typo** shows what the player typed as the correct row and "Full answer: Vincent van Gogh" in the panel.
8. **Share step content.** The sheet shows the portrait image, the text version in a sunken box, one line saying what is sent and that neither spoils the quiz, and one primary, "Share result". There is no separate "Copy text" action: the system share sheet has Copy.
9. **The sheet never waits for the picture.** It opens with the text; a skeleton holds the picture's place after 100 ms. "Share result" tapped before the picture is ready sends the picture if it arrives within 3 s, and the text alone if not. The 100 ms and 3 s are proposals (tunable).
10. **Failure offers the text, not a retry** (experience map D7). The primary becomes "Share as text".
11. **No "Shared" toast.** The app cannot know what the receiving app did. When the system sheet closes, the app's sheet closes and focus returns to the button that opened it.
12. **Image grid sizes.** Portrait: one row up to 5 squares, then two rows; the squares take the card's width (72 dp at 8). Square: one row. Both formats are made for every quiz; the sheet previews portrait. Which format a receiving app gets is FE-18's (proposed: portrait).
13. **A result waiting to sync is shared as it stands.** The percentile is not on the image or in the text, so nothing is missing offline.

## Open points

1. Board 19's frames show the results behind the scrim as a stand-in (mascot and "6 of 8 correct"). Board 17 is the source; if its settled screen differs much, swap the stand-in in `g-review.mjs` (`behind`).
2. The offline banner's string on 19.5 ("You’re offline. Your result is saved on this phone.") is a stand-in until board 17's wording is fixed; the copy table marks it.
3. The flag pictures are stand-ins for question media. In the session, before the answer, their alt text must not name the country (A11Y-10); board 10 owns that.
4. Several sources: DS-03 14.1 draws a "Sources" heading with one link row each. The boards show one source per question, because `QUIZ` has one.
5. A Practice replay of a non-daily quiz earns half XP (PLAY-02); its line under the button is in the copy table and not drawn.
6. The symbol characters ■ and ⊠ render at different sizes in some fonts. FE-18 should check them in the Android share targets the team cares about.

## Edge cases (plan §7)

| Case | Answer |
|---|---|
| Empty | n/a for both; stated in each board's header |
| Error | Share image fails: 19.3c, 19.3d. A source that cannot open: the in-app browser's own page (18.1 note) |
| Offline | Review needs no network (header of board 18). Sharing offline: 19.5 |
| Slow | Picture not ready: 19.3a, 19.3b |
| Duplicate and retry | "Share result" opens one system sheet; a second tap while it opens does nothing (19.1 note on focus and the modal). "Play again for practice" starts one session |
| Concurrent | None on these screens |
| Time zone and DST | The date on the image, in the text and under the review title is the daily's local date (DLY-02), not the moment of sharing: a result shared after midnight still says December 13 |
| Largest text | 18.1d, 18.2d (the picture moves above its name); 19.1d (full-height sheet, text version without its box, primary pinned). The image itself never scales |
| Screen reader | Reading order on every row; headings per question (18.1); one label for the image (19.1, 19.6) |
| Reduce Motion | Written on every row; nothing here moves beyond a fade and the platform's sheet |

## Handoff notes

- **FE-16 (results and review):** the review is a pushed route with the native header; a plain list, not virtualised (at most 20 items). Rows reuse AnswerButton and OrderingRow in result states as non-interactive views (no radio role, no press state). Each question is a heading; hide the panel's verdict line from the reader here. "Play again for practice" starts a Practice session of the same quiz.
- **FE-18 (share):** the sheet is the native form sheet of 16.3. Render the image with Skia off-screen at both formats; hand the PNG and the text to the system share API with the title in `share.system.title`. Apply the 100 ms skeleton and 3 s ceiling. On failure show the fallback and share text only. No toast after sharing.
- **FE-06, FE-12:** nothing new; Today's completed card (board 3) opens both screens with the same buttons.

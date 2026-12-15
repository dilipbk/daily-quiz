# DS-07 critique, part A: boards 1 to 8

Independent critique of DS-07 (issue #53), boards 1 to 8: Inbox, History, Enter a code, Send a challenge, Challenge landing, Result and comparison, Block, Report. Boards 9 to 20 are another critic's (part B).

| | |
|---|---|
| **Critic** | Claude Fable 5.2, a subagent in a fresh context (worktree `agent-ac528cd8e554b71f5`), 2026-12-15 |
| **Judged** | Branch `design/DS-07-compete-profile-settings` at `0ed87cf`; boards rebuilt from `docs/design/checks/ds-07/b01.mjs` to `b08.mjs` (15 files, 177 frames, probe: 0 issues) |
| **Skills** | `design:design-critique` and `design:accessibility-review` (standards §6) are not installed here; the critique was done by hand against the rules |
| **Result** | 7 blockers, 12 should-fix, 4 minor |

## 1. The brief (verbatim)

> Independent design critique of DS-07 (issue #53), PART A: boards 1 to 8 (Inbox, History, Enter a code, Send a challenge, Challenge landing, Result and comparison, Block, Report) of the daily-quiz app "Octoday" (Expo mobile app; Android frames first). Another critic does boards 9-20; don't review those.
>
> You are a critic, not the designer. Judge the frames against the rules; don't trust anyone's claims about them.
>
> The boards: branch `design/DS-07-compete-profile-settings`, head `0ed87cf`, generator under `docs/design/checks/ds-07/` (`README.md` says how to build: `for b in docs/design/checks/ds-07/b0[1-8]*.mjs; do pnpm exec node "$b"; done` writes `out/*.dc.html` and `.json` measurements). Screenshot frames with `OUT=<absolute path to ds-07/out> sh docs/design/checks/ds-04/shot.sh <board-file> W H x y w h [scale]` (needs Google Chrome; read shot.sh for the arguments) and LOOK at them: a critique that only measures is unfinished.
>
> Rules:
> - `docs/design-standards.md` (pass or fail; §6 says how a critique is written and what makes it finished). Cover every rule that applies, including 1.5, 1.8 and §3 (Reduce Motion, haptics, motion notes) and 4.6 (strings 40% longer) on every board, not one.
> - `docs/roadmap.md` row DS-07: done-when, challenge half: every challenge state has an artboard.
> - `docs/spec.md` (on the branch, version 1.7) CHL-01, CHL-02, CHL-03, CHL-05, SEC-07, SOC-03, SAFE-01, SAFE-02, SAFE-05, PLAY-05, ONB-01, ONB-06, BDG-01 and what they cite; ADR 0117 on the branch.
> - `docs/design/ds-03-design-system.md` (components, tokens; Android rules at ~line 1243) and `docs/design/ds-04-core-loop.md` (results screens these build on).
> - `CLAUDE.md` "Both designers design as mobile designers": one hand, one thumb, two minutes; thumb reach, largest text and the screen reader from the first artboard.
> The record `docs/design/ds-07-compete-profile-settings.md` says what the designer intended; use it to find frames, but judge the frames.
>
> Check at least: every largest-text and densest frame by eye; the challenge flow end to end (send, link/code, landing, play, waiting, result, comparison, rematch); thumb reach of primaries; screen-reader order and labels; contrast in light, dark, high contrast; neutral wording for blocked/missing (SAFE-02); offline honesty; consistency with DS-03/DS-04.
>
> Write `docs/design/ds-07-critique-part-a.md`: findings numbered, each with severity (blocker / should-fix / minor), frame id(s), the rule or requirement ID, what you saw, a suggested fix. Blockers only for a failed pass-or-fail rule or requirement. End with what you checked and found sound, and which frames you did NOT look at by eye.

## 2. How severity is used

- **Blocker**: a numbered rule of the standards or a requirement fails on the frames, and I could show it by a frame, a measurement or the frame's own notes.
- **Should-fix**: a checklist line of standards §6 fails, the frames and their notes contradict each other, or a rule fails only on a reading the PM may rule otherwise (said so in the finding).
- **Minor**: an opinion, with the rule or principle it leans on.

## 3. Findings

| # | Severity | Frames | Rule | What I saw | Suggested fix | Designer's answer |
|---|---|---|---|---|---|---|
| 1 | blocker | 3.1d, 4.1d, 8.1d, 8.3d | 1.3, A11Y-03 | At the largest text the sheet's primary label is clipped. Measured in the DOM: 4.1d "Send challenge" is 138 dp of text in a 56 dp button (both lines cut, unreadable); 3.1d "Find challenge" 138 dp in 106 dp, the second line cut by the button edge and the keyboard; 8.1d and 8.3d "Send report" 69 dp in 56 dp, and 8.1d's button is cut again by the screen edge. The layout probe reports 0 issues, so it does not catch this. | Let Button L grow with its label inside a sheet as it does on a screen (5.1d, 6.1d grow to 162 to 166 dp). Add a probe check: a button's text height may not exceed the button's. | |
| 2 | blocker | 1.1a to 1.1d | 1.7 | Two filled primary buttons on one state: "Play challenge" and "Continue challenge". With two Your turn cards there would be three. DS-03 10.6 lets each card carry a primary, but 1.7 allows one per state, and the board's own intro says "the one primary on the screen when it is alone". | Apply DS-03's Today rule to Compete: the first playable card owns the primary, every card below is secondary. Draw a state with two Your turn cards. | |
| 3 | blocker | 1.1, 1.6, 4.8, 2.1 (cards); 5.1, 5.7 | 1.4, A11Y-01, 1.9, SAFE-01 | The frames disagree on whether a card is tappable. Board 1's intro: "Every card opens its screen". 4.8: "Taps: 1 to its landing", the waiting card opens 5.7. But every card is an `article` with no role, and 1.1's reading order says "Waiting cards have no control". So the only way to 5.7 (the code, Share again) has no role or label; a screen-reader user cannot get there. Same for the Your turn card: 1.1 says "1 to play", 5.1 says it opens "from a Your turn card" and "1 to accept and play". If the card's button plays at once, the landing with Report and Block (5.9) is reachable only by the unlabelled card tap; if it opens the landing, the count is 2 taps and two buttons in a row say "Play challenge". | Decide one. Either the card is a button ("Open challenge", with its actions as buttons after it) and the notes say so, or each card gets a visible control to its screen (a tertiary "See the challenge" as History has "See the comparison"). Correct the tap counts on 1.1 and 5.1. | |
| 4 | blocker | 3.3, board 3 header, 5.6 | ADR 0117 (consequence 2, q13), SAFE-02, SOC-03 | By code, a missing code and a blocked sender get different screens. 3.3 shows "We can't find this code" in the sheet for a code that does not exist; its note and the board's "not drawn" line send a "found but blocked" code to the landing's "This challenge isn't available" (5.6). The server returns one answer for both, so the app cannot tell them apart; built as written, a blocked player learns it from which screen appears. | One outcome per channel: by code, both show 3.3's error in the sheet; by link, both show 5.6. Remove "blocked" from board 3's "found but" list and from 3.3's note. | |
| 5 | blocker | 6.1a to 6.5b | RES-01 (step 4), STK-01 | The challenge results drop the streak row (4.6a has it, 6.1a does not; the record's decision 8 says it was dropped "to keep one screen"). STK-01 counts a challenge toward the streak, so a challenge that is the day's first qualifying session shows no streak update anywhere on its results. | Keep the streak row. If one screen matters, let the summary scroll above the pinned Next quiz, as it already does at the largest text (6.1d). | |
| 6 | blocker | Board 6 (6.6), board 2, 4.9 | 1.1 | States a reachable screen needs, not drawn and not "n/a": (a) the comparison opened from a History card needs the opponent's answers from the server, but has no loading, slow, error or offline frame (board 6's "never waits on the network" is true of the results only); (b) History offline, the only place Rematch and Challenge back are disabled, is described in words ("as 1.6"), with no frame; (c) Rematch or Challenge back that fails to start (4.9 draws loading only). | Draw 6.6 loading, slow, couldn't load and offline; one History offline frame with the disabled buttons and their reason in words; 4.9's failure with Try again. | |
| 7 | blocker | 5.5a to 5.5c, 2.1 (the "Amira's challenge ended" card) | SAFE-01, SOC-03 (ADR 0117 q4) | The expired landing names the sender ("Amira's challenge was open for 3 days") and has no More options button (DOM: Back and the primary only). A received challenge that expired unplayed has no comparison, so there is no screen from which Amira can be reported or blocked, although her username is shown on the card and the landing. | Keep More options on 5.5 with "Report Amira K." and "Block Amira K." (no "Report quiz" needed), and give the expired card a route to it (finding 3). | |
| 8 | should-fix | 1.1a | 1.6 (team default) | "Play challenge" on the first card spans 320 to 368 dp of 915: the upper half. The note says "about 380 pt, inside the natural thumb zone" on a 844 pt iPhone, which is also the upper half. On a reading that 1.6 applies to a list's first card, this fails; the PM may rule lists out. | Either rule that a list screen's first-row action satisfies 1.6, or put Your turn's card low (for example a pinned "Play challenge" for the oldest Your turn). Correct the note either way. | |
| 9 | should-fix | 8.5, 8.6, 8.7, 8.10 ("Done"); 5.10 ("Not now") | 4.1 | "Done" names no action; it is the same class of label as "OK", which 4.1 fails. "Not now" has no verb either. The record says "Not now dismisses without acting"; 4.1 has no such exception. It may deserve one, as "Next quiz" got. | "Close" (DS-04 already uses it) for the sheets; "Skip for now" (DS-05's words) or "Play later" on 5.10. Or amend 4.1. | |
| 10 | should-fix | 1.1a to d, 1.6, 4.8 (waiting); 2.1, 2.3 ("No one accepted") | ADR 0117 (q1), 1.12 | "Waiting for someone to accept" and the expired "No one accepted" card show the avatar "AK", Amira's initials, although no one has accepted. It reads as "Amira has it". | A neutral placeholder avatar (a person outline) or none, until someone accepts. | |
| 11 | should-fix | 2.1 (expired cards), 5.5, board 7 intro | SAFE-02, 4.2, 1.9 | Board 7 says challenges ended by a block "show as expired". The expired copy states "It was open for 3 days" / "Amira's challenge was open for 3 days", which is false for a challenge cut short by a block, and the early end is itself a hint. Also: "Start a new challenge" on a received challenge that was never played has no defined target (the send sheet needs a played quiz, CHL-01; 6.7 defines it for the sender only). | For a block-ended challenge drop the duration: "This challenge has ended." Say on 2.1 what "Start a new challenge" does on the received card (play the quiz first, then the sheet), or use "Play World capitals" as 5.5 does. | |
| 12 | should-fix | 8.6 | 4.3, offline honesty | The note says this state covers "offline or a failed send", but the copy says "You're offline." A player who is online when the server fails is told something untrue. | "We couldn't send your report yet. It's saved, and we'll send it when we can." | |
| 13 | should-fix | 4.6, 6.4, 4.9 | 1.1, 1.9, 4.2 | 4.6 and 6.4 draw the same moment (the sender's results after sending) two ways: 4.6 with no verdict block, 6.4 with "Waiting for someone to accept". No note says when 6.4 appears. After Rematch or Challenge back the sender's result waits for a named player; that state is not drawn. 6.4's "We'll tell you when they've played" is true only with the Challenges notification on. | Say which one the player sees after sending (I would keep 6.4 and drop the plain 4.6). Draw the rematch result: "Waiting for Sam". Copy: "You'll see who won in Compete." | |
| 14 | should-fix | 7.2d | DS-03 16.8, 1.4 | At the largest text the stacked buttons are drawn Cancel above Block (y 2401 and 2461). The note beside it and DS-03 16.8 both say the destructive button comes first in the stack. The alert is also drawn in the middle of a 4555 dp scroll, not over one screen, so the frame does not show what the player sees. | Stack Block above Cancel, or change the note and DS-03; draw the frame cut at one screen (`oneScreen`, as board 8 does). | |
| 15 | should-fix | 1.1a, 1.1d | 1.6, 1.9, DS-02 D3 | With four cards "Enter a code" starts at 984 dp, below the 819 dp fold; at the largest text it is the last item of about 3.7 screens. A player holding a code sees no way in until they scroll past every card. | Put Enter a code in the header (an action beside the title) or above the list. | |
| 16 | should-fix | 5.4, 5.5, 5.6, 5.8 against 5.10 | 1.9, ONB-01, ADR 0117 (q3) | A first launch from a link is drawn only for a live challenge. If the link is expired, taken, not available or the phone is offline, the frames' actions ("Go to Compete", "Play World capitals", "Try again") assume a player who has finished onboarding; none says where a first-launch player goes (interests step?). | A note on 5.5, 5.6 and 5.8 (and one frame) for the first-launch case: the primary goes on with onboarding at the interests step. | |
| 17 | should-fix | 1.2, 1.4, 1.5, 5.10, 7.3, 7.4, 8.10; board 6 | 1.8, 3.1 | Haptic not named for: "Challenge a friend" and "Try again" (1.2, 1.4, 1.5; board 1 names only Play, Continue and Enter a code), "Not now" (5.10), the toast's Undo (7.3, 7.4), "Block Amira K." (8.10). Motion: "The comparison fades in" (board 6) has no token; no board restates the pressed state (it rests on DS-03 13.1 by reference, which I accept). | Add the missing haptic names (or one line: "every Button takes 13.1's haptic by variant") and the token on the comparison's fade. | |
| 18 | should-fix | 6.1 to 6.5 | RES-02 | The challenge results keep Review answers and Next quiz but drop Share (and Challenge a friend, which is reasonable here). RES-02 lists Share among the results' actions with no exception for a challenge. | Keep "Share result", or record the exception in the spec. | |
| 19 | should-fix | 5.1, 5.10 | SOC-03, 4.2 | The sender is told "They'll see your username, Quinn F., and your score" (4.1). The receiver is told only "Amira will see your score", though accepting also shows Amira their username (6.6 on Amira's side, her waiting card). On 5.10 this is a brand-new player. | "Amira will see your username and your score." | |
| 20 | minor | 6.1 against 6.6 | 4.5, L10N-09 | Two formats for one duration: "1 min, 40 sec" on the results, "1 min 40 s" on the comparison one tap later. | One `Intl.DurationFormat` style on both. | |
| 21 | minor | 1.1, 2.1, 4.8 (card labels); every sheet | 4.4 | The record says no screen-reader label holds " · ". Card labels do: "World capitals · Geography." The sheet's handle is labelled "Drag handle", which names the part, not what it does. | Commas in the card label, as DS-03 10.6 writes it; "Close" or the platform's own label on the handle. | |
| 22 | minor | 4.1 | 1.12 | "your username, Quinn F." The record's sample data gives the username as Quinn and Quinn F. as the display name. | Use one. | |
| 23 | minor | 4.6a, 4.6c, 4.7a | Checklist: five-second read | The top toast sits over the score ("6 of 8" is half covered) while it shows. | Offset the toast below the header, above the score's block, or let the content shift. | |

## 4. Verdict by rule

P pass, F fail (finding number), n/a. One column per board.

| Rule | 1 Inbox | 2 History | 3 Code | 4 Send | 5 Landing | 6 Result | 7 Block | 8 Report |
|---|---|---|---|---|---|---|---|---|
| 1.1 States | P | F (6) | P | F (6, 13) | P | F (6, 13) | P | P |
| 1.2 Themes (L, D, HC on every row) | P | P | P | P | P | P | P | P |
| 1.3 Largest text | P | P | F (1) | F (1) | P | P | P (14 noted) | F (1) |
| 1.4 Screen reader | F (3) | F (3) | P | F (3) | P | P | P (14 noted) | P |
| 1.5 Reduce Motion beside each animation | P | P | P | P | P | P | P | P |
| 1.6 Touch and reach | P targets; 8 and 15 noted | P | P | P | P | P | P | P |
| 1.7 One primary | F (2) | P | P | P | P | P | P | P |
| 1.8 Feedback | F (17) | P | P | P | F (17) | P | F (17) | F (17) |
| 1.9 Flow, taps written | F (3) | F (11) | P | P | F (3, 16) | F (13) | P | P |
| 1.10 Native chrome | P | P | P | P | P | P | P | P |
| 1.11 Tokens and components | P | P | P | P | P | P | P | P |
| 1.12 Real copy | P (10 noted) | P (10 noted) | P | P (22 noted) | P | P | P | F (9, 12) |
| 1.13 Accessibility targets (§2) | F (3) | F (3) | F (1) | F (1) | P | P | P | F (1) |
| 1.14 Indexed | n/a: `docs/design/screens.md` is DS-09's and does not exist yet | | | | | | | |
| A11Y-01 | F (3) | F (3) | P | F (3, 4.8) | P | P | P | P |
| A11Y-03 | P | P | F (1) | F (1) | P | P | P | F (1) |
| A11Y-05 | P | P | P | P | P | P | P | P |
| A11Y-06 (computed, every frame) | P | P | P | P | P | P | P | P |
| A11Y-07 (measured, every frame) | P | P | P | P | P | P | P | P |
| A11Y-02, -08 to -12 | n/a (session, timer, drag, media, tablet, settings) | | | | | | | |
| A11Y-13 | P (no sound carries anything) | P | P | P | P | P | P | P |
| 3.1 Four parts per animation | P | P | P | P | P | F (17) | P | P |
| 3.2 Transform and opacity only | P | P | P | P | P | P | P | P |
| 3.3 Reduce Motion: fade ≤ 150 ms | P | P | P | P | P | P | P | P |
| 3.4 Celebrate only on named rewards | n/a | n/a | n/a | n/a | n/a | P (as DS-04 17; a win adds none) | n/a | n/a |
| 3.5 No animation delays a tap | P | P | P | P | P | P | P | P |
| 3.6 Nothing loops while waiting | P (skeleton only) | P (loading row only) | P | P | P | P | P | P |
| 3.7 Haptics from §12.6 | P | P | P | P | P | P | P | P |
| 4.1 Verbs | P | P | P | P | F (9) | P | P | F (9) |
| 4.2 Facts, no blame or urgency | P | F (11) | P | P | P (19 noted) | P (13 noted) | P | P |
| 4.3 Errors say what and what next | P | P | P | P | P | P | P | F (12) |
| 4.4 Labels without role | P (21 noted) | P | P | P | P | P | P | P |
| 4.5 Singular, plural, formats | P | P | P | P | P | P (20 noted) | P | P |
| 4.6 40% longer (judged; no pseudo-localized frame exists) | P | P | P | P | P | P; watch 6.6's two results on one line | P | P |
| 4.7 i18n keys | not checked (`copy.tsv`, DS-11) | | | | | | | |
| 4.8 Voice | P | P | P | P | P | P | P | P |
| §5 New token or component | P: none added; the draw tag and the "someone" waiting copy are new states of 10.6, a proposed DS-03 ticket | | | | | | | |

Roadmap done-when, challenge half ("every challenge state has an artboard"): **pass**. I found a frame for each: your turn (1.1, 5.1), in progress (1.1), waiting for someone (1.1, 4.8, 5.7, 6.4), waiting for a named player (1.1), won (2.1, 6.1, 6.6), lost (2.1, 6.2), draw (2.1, 6.3), expired received (2.1, 5.5), expired with no one (2.1, 6.7), taken (5.8), not available (5.6), your own (5.7). Finding 6 is about screen states (rule 1.1), not challenge states.

## 5. Checklist (standards §6)

| Line | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Five-second read | P | P | P | P | P | P | P | P |
| The primary is the most prominent, nothing competes | F (2) | P | P | P | P | P | P | P |
| Matches its siblings | P | P | P | F (13) | P | F (5, 20) | F (14) | P |
| Every persona can finish from these frames | F (3) | F (3) | F (1) | F (1) | P | P | P | F (1) |
| Nothing adds a wait or a tap | F (15) | P | P | P | P | P | P | P |
| Empty, error, offline and slow give a way forward | P | F (6) | P | P | F (16) | F (6) | P | P |

## 6. Checked and found sound

- **Contrast**, by script over all 177 frames (computed colour against the composited background, opacity included): no text under 4.5:1 (3:1 large). The lowest is 5.01:1, white on the Geography paper in dark (5.1b). Not checked: non-text edges (field outlines, the disabled dashed edge).
- **Targets**, by script over all 177 frames: no button, tab, link, option or field under 48 × 48 dp; no two stacked buttons closer than 8 dp.
- **Themes**: every row has light, dark and high-contrast frames. Dark uses the tonal surfaces. High contrast adds edges and keeps won, lost and draw in words and icons.
- **Largest text**, outside finding 1: 1.1d, 2.1d, 5.1d, 6.1d, 6.6d and 4.7d show no clipping, truncation or overlap; cards put the action under the title; the comparison's table becomes sentences; alert and field text scale 2× (measured), branded text further.
- **SEC-07**: nothing accepts without a tap; the code only opens a landing.
- **SAFE-02 wording by link**: 5.6 is neutral for a missing code and for a block; 7.2 says what changes and "Amira isn't told"; 8.10 "They won't be told".
- **A11Y-05**: won (tick), lost (flag), draw (equals), correct and incorrect (tick and cross with the word) never rest on colour.
- **ADR 0117**: first to accept takes it (4.1, 5.7, 5.8); a draw has its own tag and "You both scored 940 points" (2.1, 6.3); time is shown and breaks no tie (6.6); Report and Block sit in More options on the landing and the comparison (5.9, 7.1); the first launch from a link has no Back and a "Not now" (5.10).
- **SAFE-01, PLAY-05, SAFE-05**: four targets, their reasons, an optional note with its count, and an acknowledgement that promises no time (8.1 to 8.11).
- **CHL-05**: Rematch and Challenge back are one tap from a card (2.1) and from the comparison (6.6).
- **Offline honesty**, outside findings 12 and 13: 1.6, 3.4, 4.4, 5.4, 6.5 and 7.4 say what is true and what works.
- **Thumb reach**: the sheets' and stack screens' primaries are at the foot (4.1, 5.x, 6.x, 8.x); empty and error states put theirs in the lower half (1.2, 1.5, 2.2).
- **Native chrome**: header, tab bar, menu, alert, sheet, dropdown and text field are the platform's, unstyled.

## 7. Limits

- **Looked at by eye (79 of 177 frames):** 1.1a b c d, 1.2a, 1.3a, 1.4c d, 1.5a, 1.6a b c; 2.1a b c d, 2.2a, 2.3a; 3.1a b c d, 3.3a b, 3.4a; 4.1a b c d, 4.3a, 4.4a, 4.5a, 4.6a c, 4.7a, 4.7d (lower part), 4.8a, 4.9a b; 5.1a b c d, 5.3c, 5.4a, 5.5a, 5.6a, 5.7a b, 5.8a, 5.9a, 5.10a; 6.1a b c, 6.1d (first two screens), 6.2a, 6.3a, 6.4a, 6.5a, 6.6a b c d, 6.7a; 7.1a, 7.2a b, 7.2d (the alert only), 7.3a, 7.4a b; 8.1a c d, 8.2a, 8.3a d, 8.4a, 8.5a, 8.6a, 8.7a, 8.9a, 8.10a, 8.11a.
- **Not looked at by eye (98 frames):** every other frame of boards 1 to 8, mostly the dark and high-contrast twins of the frames above: 1.2b c, 1.3b c, 1.4a b e, 1.5b c; 2.2b c, 2.3b c; 3.2a b c, 3.3c, 3.4b c; 4.2a b c, 4.3b c, 4.4b c, 4.5b c, 4.6b, 4.7b c, 4.8b c, 4.9c; 5.2a b c, 5.3a b d e, 5.4b c, 5.5b c, 5.6b c, 5.7c, 5.8b c, 5.9b c, 5.10b c; 6.2b c, 6.3b c, 6.4b c, 6.5b c, 6.7b c; 7.1b c, 7.2c, 7.3b c, 7.4c; 8.2b c, 8.3b c, 8.4b c, 8.5b c, 8.6b c, 8.7b c, 8.8a b c, 8.9b c, 8.10b c, 8.11b c. The contrast and target scripts covered them; nothing else did.
- The notes beside each row were read from the board sources (`b01.mjs` to `b08.mjs`), not from the rendered boards.
- Not checked: tap counts against the experience map (DS-02), `copy.tsv` and its keys (4.7), iPhone, anything on a real device (TalkBack order, the system share sheet, the platform alert at 200%).
- 4.6 is my judgement from the default frames; no frame draws longer strings.

## 8. Response (designer, fix round 1, part A)

Boards 1 to 8 rebuilt at the fix commit: 18 files, all under 8000 px, layout probe and the new overflow probe 0 issues, `states.mjs --check` passes.

1. Fixed: the sheet body lays out as grid rows at content height, so Button L grows with its label (3.1d, 4.1d, 8.1d, 8.3d); 8.1d is drawn scrolled to Send report. `g-compete.mjs` adds a probe for a label taller than its button and a sheet button cut by its container; it caught all four frames before the fix.
2. Fixed: the first challenge the player can play owns the one primary, pinned above the tab bar; every card button is secondary (1.1, 1.6, 7.3, 7.4). New 1.7 draws two Your turn cards with one primary.
3. Fixed: the card is not a control. Each card carries its route as a button: Open challenge (to 5.1), Continue challenge, See the challenge (to 5.7 or 5.5), See the comparison, See your result (1.1, 1.6, 1.7, 2.1, 2.3, 4.8). Tap counts agree: 2 to play from the Inbox (1.1, 1.7, 5.1).
4. Fixed: by code, a missing code and a blocked sender both show 3.3's error; by link, both show 5.6 (3.3 note, board 3 "not drawn", 5.6, the state table's label).
5. Fixed: the challenge results keep DS-04's streak row; the summary scrolls above the pinned Next quiz (6.1 to 6.5, 6.11, 4.6, 4.7).
6. Fixed: new 6.8 (comparison loading, 3 s, 6 s), 6.9 (couldn't load), 6.10 (offline, not on this phone); new 2.4 (History offline, Rematch and Challenge back disabled, reason in words); new 4.10 (Rematch couldn't start, Try again).
7. Fixed: the expired landing keeps More options (5.5); new 5.11 draws its menu with Report Amira K. and Block Amira K.; the expired card reaches it by See the challenge (2.1, 2.3).
8. Fixed: the primary is pinned in the lower half, 747 to 803 of 915 dp, about 690 pt on a 390 × 844 iPhone (1.1, 1.6, 1.7); the reach note is corrected. No new exception.
9. Fixed: "Done" is "Close" (8.5, 8.6, 8.7, 8.10); "Not now" is "Play later" (5.10). No new exception to 4.1.
10. Fixed: the waiting and no-one-accepted cards show a person outline instead of initials until someone accepts (1.1, 1.6, 1.7, 2.1, 2.3, 4.8).
11. Fixed: expired copy names no duration: "It ended before you played it.", "Your challenge has ended.", "Amira's challenge ended before you played it." (2.1, 2.3, 5.5, 5.11); the received expired card's action is "Play World capitals" (2.1, 2.3); board 7's intro says why.
12. Fixed: 8.6 reads "We couldn't send your report yet. It's saved, and we'll send it when we can."
13. Fixed: 4.6 now shows 6.4's waiting verdict, the one screen after sending; 6.4's line is "You'll see who won in Compete."; new 6.11 draws the rematch result, "Waiting for Sam".
14. Fixed: at the largest text Block stacks above Cancel, and 7.2d is cut at one screen.
15. Fixed: Enter a code is Compete's header action on every Compete frame (1.1 to 1.7, 2.x, 4.8, 7.3, 7.4); the empty Inbox also keeps it under its primary (1.2).
16. Fixed: new 5.12 draws a first launch from a link that has ended (no Back, "Choose your interests" goes on with onboarding at the interests step); 5.4, 5.5, 5.6, 5.8 and 5.10 say so in their notes.
17. Fixed: every Button's haptic is named by variant on boards 1, 2, 4, 5, 6, 7 and 8 (Challenge a friend, Try again, Play later, Undo, Block Amira K., the new buttons); the comparison's fade names its token (opacity, base).
18. Fixed: the challenge results keep DS-04's actions, Share result and Challenge a friend included (6.1 to 6.5, 6.11). No spec change.
19. Fixed: "Amira will see your username and your score." (5.1, 5.9, 5.10).
20. Fixed: one Intl.DurationFormat short style: "1 min, 40 sec" and "4 sec" on the comparison as on the results (6.6, 6.7, 7.1, 7.2, 8.x backgrounds).
21. Fixed: card labels use commas, not " · " (every card frame; `copy.tsv`'s `a11y.*` rows). Answered: the handle keeps "Drag handle", the platform's own label for Material's sheet drag handle, which TalkBack reads with its expand, collapse and dismiss actions (rule 1.10); DS-04's `lib.mjs` sheet uses it too.
22. Fixed: "your username, Quinn" (4.1), as the record's sample data.
23. Fixed: the toast sits just above the pinned bar, clear of the score (4.6, 4.7).

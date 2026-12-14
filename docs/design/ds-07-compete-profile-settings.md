# DS-07: compete, challenges, profile, badges, settings, report, block and forced update

Ticket DS-07, issue #53. UI designer, 2026-12-14. Built from DS-03's tokens and components on the plan in [`docs/plans/DS-07.md`](../plans/DS-07.md), approved with the PM's and the owner's rulings of 2026-12-14 (ADR 0117 for questions 1 to 4; questions 5 to 20 as proposed in the plan). The ticket is built in two runs on one branch: **part A** (boards 1 to 8: Compete, the challenge flow, block and report) is here; **part B** (boards 9 to 20: profile, badges, Settings, forced update) adds its rows to each section below, marked "Part B".

The artboards are on the design canvas (https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6), page **Compete, profile and settings (DS-07)**. Part A: 8 boards in 15 files, 177 frames.

## 1. How to read the boards

- One board per screen; one row per state; one frame per theme or text size. Frame `2.1b` is board 2, state 1, second frame (dark). A board taller than the canvas's 8000 px is published in parts (`-1`, `-2`, `-3`), frame numbers running on.
- Android, 412 × 915 dp (ADR 0104). Every state has light, dark and high-contrast frames; the default and densest states a largest-text frame (AX5 or 200%, whichever is bigger per type token; bars and the keyboard cap at 1.6×). A dashed line marks one screen on those frames. A sheet at the largest text is drawn at full height, cut at one screen.
- Beside each row: reading order, role, label and state, focus and announcements, haptics and sound, motion and its Reduce Motion version, taps, reach and targets, copy forms, tokens and components. Orange discs on the light frame are the reading order; behind a sheet, menu or alert the screen carries none. Each board's header lists the states not drawn, with the reason.
- Sample data (plan §2): the player Quinn F.; opponents Amira K., Sam K., Kenji T.; the quiz "World capitals" (Geography, 8 questions).
- No proposals are drawn: every answer the boards show is ruled (ADR 0117, plan §9).

## 2. Index

| Board (canvas files) | Frames | Requirements |
|---|---|---|
| 1 Compete: Inbox (`ds07-01-compete-inbox-1.dc.html`, `ds07-01-compete-inbox-2.dc.html`) | 1.1 Default: your turn, in progress and waiting: 1.1a, 1.1b, 1.1c, 1.1d<br>1.2 Empty: no challenge yet: 1.2a, 1.2b, 1.2c<br>1.3 Loading: 1.3a, 1.3b, 1.3c<br>1.4 Slow: after 3 s and after 6 s: 1.4a, 1.4b, 1.4c, 1.4d, 1.4e<br>1.5 Couldn’t load: 1.5a, 1.5b, 1.5c<br>1.6 Offline, with the cached list: 1.6a, 1.6b, 1.6c | CHL-01, CHL-03, CHL-05, §8.3 (compete)/index, §9.1, §10.1, OFF-03, ADR 0117 (q1), A11Y-01, A11Y-03, A11Y-05, A11Y-07 |
| 2 Compete: History (`ds07-02-compete-history.dc.html`) | 2.1 Won, lost, draw and expired: 2.1a, 2.1b, 2.1c, 2.1d<br>2.2 Empty history: 2.2a, 2.2b, 2.2c<br>2.3 Loading more at the list’s end: 2.3a, 2.3b, 2.3c | CHL-01, CHL-03, CHL-05, BDG-01, ADR 0117 (q1, q2), A11Y-01, A11Y-05, A11Y-07 |
| 3 Enter a code (`ds07-03-enter-code.dc.html`) | 3.1 Typing, keyboard up: 3.1a, 3.1b, 3.1c, 3.1d<br>3.2 Checking: 3.2a, 3.2b, 3.2c<br>3.3 Code not found: 3.3a, 3.3b, 3.3c<br>3.4 Offline: 3.4a, 3.4b, 3.4c | CHL-01, CHL-02, SEC-07, DS-02 D3, ADR 0110, q20, A11Y-01, A11Y-07 |
| 4 Send a challenge (`ds07-04-send-challenge-1.dc.html`, `ds07-04-send-challenge-2.dc.html`) | 4.1 The sheet: 4.1a, 4.1b, 4.1c, 4.1d<br>4.2 Creating: 4.2a, 4.2b, 4.2c<br>4.3 Couldn’t create: 4.3a, 4.3b, 4.3c<br>4.4 Offline: 4.4a, 4.4b, 4.4c<br>4.5 The system share sheet (stand-in): 4.5a, 4.5b, 4.5c<br>4.6 Challenge sent: 4.6a, 4.6b, 4.6c<br>4.7 First challenge sent: the save-progress card: 4.7a, 4.7b, 4.7c, 4.7d<br>4.8 Sent: the waiting card on Compete: 4.8a, 4.8b, 4.8c<br>4.9 Rematch and Challenge back: one tap: 4.9a, 4.9b, 4.9c | CHL-01, CHL-02, CHL-05, ONB-03, NTF-01, §10.1, ADR 0117 (q1), q14, q15, A11Y-01, A11Y-07 |
| 5 Challenge landing (`ds07-05-challenge-landing-1.dc.html`, `ds07-05-challenge-landing-2.dc.html`) | 5.1 Default: from a link: 5.1a, 5.1b, 5.1c, 5.1d<br>5.2 Loading: 5.2a, 5.2b, 5.2c<br>5.3 Slow: after 3 s and after 6 s: 5.3a, 5.3b, 5.3c, 5.3d, 5.3e<br>5.4 Offline: the link is kept: 5.4a, 5.4b, 5.4c<br>5.5 Expired: 5.5a, 5.5b, 5.5c<br>5.6 Not available: no such code, or blocked: 5.6a, 5.6b, 5.6c<br>5.7 Your own challenge: 5.7a, 5.7b, 5.7c<br>5.8 Already taken: 5.8a, 5.8b, 5.8c<br>5.9 More options: Report and Block: 5.9a, 5.9b, 5.9c<br>5.10 First launch from a link: 5.10a, 5.10b, 5.10c | CHL-01, CHL-02, CHL-03, SEC-07, SOC-03, SAFE-01, ONB-01, ONB-06, DS-02 D6, ADR 0117 (q1, q3, q4), q13, q17, §8.3 challenge/[code], A11Y-01, A11Y-07 |
| 6 Challenge result and comparison (`ds07-06-challenge-result-1.dc.html`, `ds07-06-challenge-result-2.dc.html`) | 6.1 Won: 6.1a, 6.1b, 6.1c, 6.1d<br>6.2 Lost: 6.2a, 6.2b, 6.2c<br>6.3 Draw: 6.3a, 6.3b, 6.3c<br>6.4 The sender’s result, waiting: 6.4a, 6.4b, 6.4c<br>6.5 The opponent’s result, waiting to sync: 6.5a, 6.5b, 6.5c<br>6.6 The comparison: 6.6a, 6.6b, 6.6c, 6.6d<br>6.7 Expired, with no opponent result: 6.7a, 6.7b, 6.7c | CHL-01, CHL-05, RES-01, RES-02, RES-05, BDG-01, ADR 0117 (q2), q14, q16, A11Y-01, A11Y-05 |
| 7 Block (`ds07-07-block-1.dc.html`, `ds07-07-block-2.dc.html`) | 7.1 The menu on the comparison: 7.1a, 7.1b, 7.1c<br>7.2 The confirmation: 7.2a, 7.2b, 7.2c, 7.2d<br>7.3 Blocked: back to Compete, with Undo: 7.3a, 7.3b, 7.3c<br>7.4 Offline: 7.4a, 7.4b, 7.4c | SOC-03, SAFE-02, ADR 0117 (q4), q13, A11Y-01, A11Y-05, A11Y-07 |
| 8 Report (`ds07-08-report-1.dc.html`, `ds07-08-report-2.dc.html`, `ds07-08-report-3.dc.html`) | 8.1 A question: no reason chosen: 8.1a, 8.1b, 8.1c, 8.1d<br>8.2 Choosing a reason: 8.2a, 8.2b, 8.2c<br>8.3 A note typed, keyboard up: 8.3a, 8.3b, 8.3c, 8.3d<br>8.4 Sending: 8.4a, 8.4b, 8.4c<br>8.5 Sent: the acknowledgement: 8.5a, 8.5b, 8.5c<br>8.6 Couldn’t send: kept, sent later: 8.6a, 8.6b, 8.6c<br>8.7 Already reported: 8.7a, 8.7b, 8.7c<br>8.8 A quiz: 8.8a, 8.8b, 8.8c<br>8.9 A player: 8.9a, 8.9b, 8.9c<br>8.10 A player, sent: block them too?: 8.10a, 8.10b, 8.10c<br>8.11 A problem with the app: 8.11a, 8.11b, 8.11c | SAFE-01, SAFE-05, PLAY-05, SOC-03, SAFE-03, ADR 0117 (q4), q10, q11, q12, ADR 0110, A11Y-01, A11Y-07 |

Part B: boards 9 to 20.

## 3. How each line is met

The done-when's challenge half, "every challenge state has an artboard", is proven by `states.mjs --check` (§6) from the built boards: every state of §12.9's `ChallengeCard` as amended by ADR 0117, and every outcome of opening a challenge, has frames.

<!-- states:start -->
| Challenge state | ChallengeCard (10.6) | Landing (board 5) | Result (board 6) |
|---|---|---|---|
| Your turn | 1.1a–d, 1.6a–c | 5.1a–d, 5.4a–c, 5.10a–c | n/a |
| In progress | 1.1a–d, 1.6a–c | n/a | n/a |
| Waiting for someone to accept (ADR 0117) | 1.1a–d, 1.6a–c, 4.8a–c | 5.7a–c | 6.4a–c |
| Waiting for a named player | 1.1a–d | n/a | n/a |
| Won | 2.1a–d | n/a | 6.1a–d, 6.6a–d |
| Lost | 2.1a–d | n/a | 6.2a–c |
| Draw (ADR 0117) | 2.1a–d | n/a | 6.3a–c |
| Expired, received and not played | 2.1a–d | 5.5a–c | n/a |
| Expired, no one accepted | 2.1a–d | n/a | 6.7a–c |
| Taken by someone else (ADR 0117) | n/a | 5.8a–c | n/a |
| Not available: no such code, or blocked | n/a | 5.6a–c | n/a |
| Your own challenge | n/a | 5.7a–c | n/a |
<!-- states:end -->

| Requirement | Where |
|---|---|
| CHL-01 | Board 4 (send), board 5 (accept: Play challenge), board 6 (comparison: score, time and each question, 6.6); draw and taken per ADR 0117 (2.1, 6.3, 5.8) |
| CHL-02 | 5.1 is the link's landing; 4.5 the message with the App Link and the code; the web page is DS-08's |
| CHL-03 | Board 1's Inbox, "Ends in" forms (1.1), expired (2.1, 5.5, 6.7); Today's "Your turn" is DS-04 boards 1 and 2 |
| CHL-05 | Rematch and Challenge back are one tap each: cards (2.1), comparison (6.6), the loading they start (4.9) |
| SEC-07 | The link and the code open a landing; accepting takes Play challenge (5.1, 3.x) |
| SOC-03, SAFE-02 | Board 7 (block, 7.2's alert), 5.6 (one neutral state for a blocked sender, q13); the list and Unblock are part B |
| SAFE-01, PLAY-05 | Board 8: question, quiz, player and app targets with their reasons (q11) and the optional note |
| SAFE-05 | 8.5's acknowledgement (q10); 8.10 offers to block after reporting a player (q12) |
| ONB-01, ONB-06 | 5.10 (first launch from a link, after the age screen, ADR 0117 q3) |
| BDG-01 | A draw does not count (2.1, 6.3 notes); the badge grid is part B |
| A11Y-01, -03, -05, -07 | The notes beside every row; AX frames; won, lost and draw by words and icon; targets measured per board |

Part B adds PRF-01, BDG-01's grid, every §7.11 group, NTF-02 to NTF-04, PRIV-02, PRIV-04, A11Y-08, A11Y-12, L10N-03, SAFE-04, PRIV-09 and §21.2, with the second table in `states.mjs`.

## 4. Decisions

1. **ADR 0117 (Proposed)** records the owner's answers to q1 to q3 and the PM's ruling on q4, with spec 1.7's amendments (CHL-01, BDG-01, ONB-01, SAFE-01, §12.9).
2. **ChallengeCard's draw state** is drawn in DS-07's frames (2.1, 6.3): an outline StatusTag "Draw" with an equals sign, the title "A draw with Kenji" and "You both scored 940 points". Won keeps the positive tag with a tick; lost takes an outline tag with a flag. DS-03's own board is unchanged (proposed ticket).
3. **Waiting before anyone accepts**: the neutral tag with a clock and "Waiting for someone to accept"; it names the player in place once someone accepts (1.1, 4.8, 5.7).
4. **At the largest text a ChallengeCard puts its action directly under its title**, as the DailyCard does (DS-03 10.1), so Play challenge stays on the first screen of the Inbox (1.1d). The avatar drops there: it is decorative.
5. **Report and Block** are in the More options menu (16.4) of the landing and the comparison, not on ChallengeCard (q4): every card opens one of those screens, so the card keeps DS-03's design.
6. **The send sheet at the largest text** puts Send challenge directly under its heading, then the line and the quiz paper (4.1d), so the action is on the first screen.
7. **Rematch and Challenge back** start the new quiz at once (4.9): the session's loading with the challenge line, no sheet and no link (q14).
8. **A challenge's results** are DS-04's results with the verdict block on top; Next quiz stays the pinned primary (q16); the streak row drops to keep one screen, since the verdict holds the challenge's news.
9. **Block works offline**: it applies on the phone and goes out with the outbox (7.4). A report that can't be sent is kept and sent once (8.6).
10. **Report's note** is the platform text field inside the sheet (ADR 0110); DS-03 16.3 drew the sheet without it. No new component.
11. **Generator:** the boards import DS-04's `lib.mjs` with `out` and `label` (DS-06's commit `9fee9f6`, cherry-picked); nothing in it is edited. `tagProposed`, which `lib.mjs` calls for a row's `proposed` field, is not defined there, so no row uses `proposed`.

Part B adds its decisions below, numbered on.

## 5. Copy (part A)

Final copy is on the boards, written to design standards §4. Strings with a variable or a plural, with proposed i18n keys:

| Key | String | Forms |
|---|---|---|
| `compete.card.endsIn` | Ends in {n} days / Ends in 1 day / Ends in {h} hr | Intl plural and relative time, from `expiresAt` in UTC |
| `compete.card.answered` | {done} of {n} answered | Intl plural |
| `compete.card.waiting.someone` | Waiting for someone to accept | none |
| `compete.card.waiting.named` | Waiting for {first} | none |
| `compete.card.won` | You won against {first} · You: {you} points. {first}: {them}. | Intl number and plural |
| `compete.card.lost` | {first} won · {first}: {them} points. You: {you}. | as above |
| `compete.card.draw` | A draw with {first} · You both scored {points} points. | as above |
| `compete.card.expired.open` | It was open for {days} days. | Intl plural; follows the tunable expiry |
| `challenge.send.body` | The first person to accept plays the same {n} questions. They have {days} days. They’ll see your username, {username}, and your score. | Intl plural |
| `challenge.share.message` | Can you beat my {right} of {n} on {quiz}? Play my challenge on Octoday: {url} (code {code}) | Intl plural; URL and code not translated |
| `challenge.landing.score` | {first} got {right} of {n} | Intl plural |
| `challenge.rematch.body` | {n} new questions from {topic}. You play first, then it goes to {first}’s Your turn. | Intl plural |
| `challenge.result.points` | {you} points to {them} | Intl number |
| `report.note.count` | {len} of 500. Only our team reads it. | Intl number |
| `block.alert.body` | {first} won’t be able to challenge you, and you won’t see each other’s challenges. Open challenges between you end now. {first} isn’t told. | none |

## 6. Checks run (part A)

- `states.mjs --check` on this record: passes (table above, 15 files, 177 frames).
- Layout probe on every board (text outside the phone, clipped text, content taller than a non-AX screen, boards over 8000 px): 0 issues on all 15 files.
- Contrast: no colour pair outside DS-03's (`contrast.txt`); `contrast.mjs` not needed.
- Every board looked at by eye in light, dark, high contrast and largest text.

## 7. Open points for the PM

1. DS-03's ChallengeCard board does not show the draw state or the "someone" waiting copy (proposed ticket, ADR 0117 consequences).
2. BE-15: one opponent per challenge set atomically by the first accept; the same answer for a missing code and a blocked sender (q13); the code format (q20).
3. BE-14: the four reason lists (q11).
4. FE-21: sync keeps running under the forced update (q19), for part B.

## 8. Not provable here

Real-device checks (TalkBack order, the system share sheet and keyboard, Android's own dropdown and alert at 200% font) wait for FE-16 and FE-17's builds.

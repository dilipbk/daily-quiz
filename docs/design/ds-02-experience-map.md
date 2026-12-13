# DS-02 Experience map

| | |
|---|---|
| **Status** | Built, reported to the PM on 2026-11-14. Eight flow maps are on the canvas. 23 questions wait for the PM; none stops a flow from reaching its end. |
| **Date** | 2026-11-14 |
| **Canvas** | https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6, page "Experience map" (private to the owner) |
| **Covers** | Spec §6, §8, §10.2, ONB-01; also §7.1, §7.3, §7.5, §7.9, §7.11, §10.3, §10.6, §15.2, §16, §17.2; roadmap §4.3 |

## What is on the canvas

| # | Artboard | Size | Shows |
|---|---|---|---|
| 1 | `map-first-launch` | 2188 x 1404 | The seven steps of ONB-01, under-13, declined reminders, the optional account, a returning player, and the time budget to the first question |
| 2 | `map-daily-loop` | 2198 x 1300 | Trigger to next day, the four DLY-04 card states, Daily 5, streak and XP, a daily left unfinished at midnight |
| 3 | `map-session-states` | 2200 x 1704 | The §10.2 machine, the events that apply in every state, the exit confirmation, restore after the app is closed |
| 4 | `map-results` | 2188 x 1304 | The RES-01 order, each RES-02 action and where it leads, review and report, results waiting to sync |
| 5 | `map-challenge` | 2194 x 1312 | Sender, recipient with and without the app, comparison, expiry, rematch |
| 6 | `map-account` | 2194 x 1468 | Guest identity, Save your progress prompts, sign-in, sign-out, account deletion |
| 7 | `map-notifications` | 2188 x 1158 | Primer, system prompt, declined, the re-offer, settings with the permission off |
| 8 | `map-states` | 2104 x 1204 | Six surfaces by four conditions: loading or slow, empty, error, offline |

How to read them:

- Solid card: a screen. Dashed black card: something automatic. Grey pill: a decision. Black pill: an End.
- Terracotta dashed card: a question for the PM, numbered as in this file. Each one states a proposed answer, so the flow can be read through it.
- Grey note: settled by the spec or the roadmap ("Settled"), or a choice made in this ticket ("Design decision").
- Small grey tags name the requirement a card meets.

The maps are set in Figtree. The drafts used the two typefaces dropped in DS-01.

## Where each flow lives (spec §8)

| Flow | Home | Presentation (§8.2, §8.3) |
|---|---|---|
| First launch | The `(onboarding)` routes, before the tabs | A stack of screens; the first quiz is the session |
| Daily loop | Today tab (§8.1) | Cards on Today |
| Session | `play/[sessionId]` | Full-screen modal: no tab bar, swipe-to-dismiss off, exit asks for confirmation |
| Results and review | `results/[sessionId]`, `review/[sessionId]` | Follows the session; share options and report are form sheets |
| Challenge | Today ("Your turn") and Compete tab; landing at `challenge/[code]` | Landing opened by the universal link; the web share page when the app is not installed |
| Account | Settings, pushed from Profile's gear | Save your progress as a card or sheet; delete account confirmed in an alert |
| Notifications | After the first quiz; Settings, Notifications | In-app primer, then the system prompt |

## First question within 30 s of first launch

This is an estimate. Nothing was timed: there is no prototype yet. The measurement belongs to DS-10 (stopwatch, at least five people) and FE-10 (emulator, then the device pass).

| Step | Brisk player | Careful player | Basis |
|---|---|---|---|
| Cold start to Welcome | 2 s | 2 s | Spec §15.2 budget for low-end Android (p75). It is written for Today and assumed here for Welcome. Not measured. |
| 1 Welcome | 3 s | 5 s | Estimate: one sentence, one tap |
| 2 Age screen | 6 s | 8 s | Estimate: read the question, set a birth year, Continue |
| 3 Pick interests | 8 s | 11 s | Estimate: scan 11 chips, tap three, Continue |
| Create the quiz | 0 s | 1 s | Assumes no wait on the network (question 5) |
| 3-2-1 intro | 3 s | 3 s | Spec §10.2, tunable; only if the first quiz is timed (question 4) |
| **Question 1 on screen** | **22 s** | **30 s** | |

The careful column is a keystroke-level estimate: reading at about 250 words a minute, 1.35 s to decide, 0.8 s to point and tap, 0.35 s for each screen change.

What this says:

- The drafter's figure of 23 s, with 7 s to spare, holds only for a brisk player. A careful player on a timed first quiz reaches question 1 at about 30 s, with no margin.
- With an untimed first quiz the range is 19 to 27 s.
- Only two figures come from the spec: the cold start and the intro. Every other figure is an assumption.
- It fails if creating the quiz waits on the network (up to the 10 s timeout, §15.2), on an offline first launch, and for a slow reader. A screen-reader user or one at the largest text size will take longer than 30 s whatever the design does.

What the flow does to stay inside the limit: three screens before the quiz, ten interactions in all (DS-05 types the birth year on the keypad: ADR 0110, owner ruling 2026-12-13),  no account, no permission prompt and no consent prompt before the first question.

Two proposals would give real margin, and both are the PM's to rule: the first quiz untimed (question 4), and starter questions shipped in the app so that the quiz is made on the device (question 5).

## What the review changed

- All eight maps switched to Figtree.
- First launch: the single "23 s" strip became a range for a brisk and a careful player; the time risks were split into two questions; a path for a returning player was added; the consent question moved to the end of the flow, where it is proposed to be asked.
- Daily loop: a daily left unfinished at midnight now has a drawn path (it ends; the new day's daily shows).
- Session states: `error` now has two exits and an End; the confirmed exit was redrawn so that `abandoned` and a kept attempt no longer contradict each other; two contradictions the drafter raised are settled from §10.3 and §10.6.
- Results: a way to leave results, and a way back from review, each ending in an End node.
- Challenge: the path after install is settled from CHL-02; the rematch step is a real step with its question beside it.
- Account: the questions state proposals; the deletion job says what happens offline.
- Notifications: the permission-off branch now ends; the system prompt notes that Android 12 and earlier have none.
- States: seven cells rewritten; four became design decisions, three carry a numbered question.
- Fixed: two cards that overlapped a lane label, one arrow that stopped short of its card.

## The drafter's 23 questions, triaged

| # | Drafter's question | Outcome |
|---|---|---|
| 1 | Guest created at launch, or after the age gate? | Open: question 1 |
| 2 | Under-13 screen: wording and re-entry | Wording belongs to DS-05. Re-entry is open: question 2 |
| 3 | Where EU and UK consent is asked | Settled in part: nothing is sent before consent (FE-21) and the switch is in Settings, Privacy (§7.11), so it cannot delay the first question. The first ask is open: question 3 |
| 4 | Is the first quiz timed? An offline first launch? | Open: questions 4 and 5 |
| 5 | When "completed" becomes "next unlock" | Open: question 7 |
| 6 | A daily in progress at 00:00 | Settled in part: an unfinished attempt cannot be resumed after its date (DLY-04, §10.6), and credit follows the local date of completion (STK-03, OFF-04, BE-06). A daily still on screen at midnight is open: question 8 |
| 7 | Where the daily goal is chosen | Open: question 9 |
| 8 | `error` has no exits | Open: question 10, drawn with the proposed exits |
| 9 | Does a Standard timer pause in the background? | Settled: every MVP session pauses (§10.3). The §10.2 row is incomplete |
| 10 | A confirmed exit is terminal, yet the daily is kept; the timer during the confirmation | Settled: both hold. `abandoned` ends that run of the machine (§10.2); a session that can be resumed keeps its snapshot until its results or the end of its date (§10.6). The timer is open: question 11 |
| 11 | PLAY-07 keeps all non-competitive sessions; §10.6 saves only the Global Daily | Settled: PLAY-07 governs, and §9.1 item 6 gives the others a Continue module. Challenges are open: question 12 |
| 12 | The target of Next quiz; no Done on results | Next quiz is open: question 13. Leaving results is design decision D2 |
| 13 | Where the ONB-03 and NTF-01 prompts sit in RES-01 | Design decision D1 |
| 14 | The server disagrees with optimistic XP or streak | Open: question 14 |
| 15 | Code entry; the path after install in the MVP | Settled: no automatic return until V1 (CHL-02). The link is tapped again or the code is used (BE-15 fetches by code; the landing route is `challenge/[code]`). Where the code is typed is design decision D3 |
| 16 | Rematch against Challenge back | Open: question 15 |
| 17 | The prompt's repeat rule; first challenge sent or finished | Settled in part: first shown on the second streak day (FE-11). The rest is open: question 16 |
| 18 | Username timing; guests | Settled in part: every player starts with a generated username (roadmap §3.1). Open: question 17 |
| 19 | An existing account meets a device guest's progress | Open: question 18 |
| 20 | Sign-out behaviour | Open: question 19 |
| 21 | Deletion scope | Settled in part: every row of personal data, local data cleared, ending on Welcome (BE-17, FE-11). Open: question 20 |
| 22 | "Relevant moment"; the reminder time for a new player; toggles with the permission off | Open: questions 21 and 22. The toggles are design decision D4 |
| 23 | Matrix cells | The finishing wait is settled: the completion is in the outbox before the first send (roadmap §4.3, RES-05). Three cells are design decisions D5 to D7. The timer and slow media is open: question 23 |

Question 6 is new: the review found it.

## Design decisions made in this ticket

The PM may overrule any of them. Each is marked "Design decision" on its map.

| # | Decision | Reason |
|---|---|---|
| D1 | Save your progress and the reminder re-offer never interrupt steps 1 to 6 of the results. At most one shows per results, as a card above the actions; Next quiz stays the primary button. | RES-01 fixes the order of the sequence; RES-02 makes Next quiz primary |
| D2 | Results are left by the native close control: the toolbar button on iPhone, back on Android. | RES-02 lists no Done; §12.1 keeps the chrome native |
| D3 | A challenge code is entered in Compete, and the web share page shows the code. | §8.1 puts challenges in Compete; CHL-01 says "link or code" |
| D4 | With the system permission off, the notification toggles stay visible but off, with one line that says so and a button to system settings. | §7.11 lists the toggles; the platform owns the permission |
| D5 | When today's set cannot be loaded, the daily card keeps its place and says so, with Try again. It is a condition of the card, not a fifth DLY-04 state. | DLY-04 has four states |
| D6 | A challenge link first opened offline shows an error state that names the connection, and the link is kept. | OFF-06: the offline state never blocks |
| D7 | If the share image cannot be made, the text version is offered. | DLY-05 already has both |
| D8 | The percentile on the results fills in when the server answers; until then its place is held. | DLY-06 needs the server; RES-05 never blocks |
| D9 | "Your turn" holds challenges whose link has been opened but not yet played, and rematches. | Inference: in the MVP a challenge reaches a player only by link, or from an opponent they have already played |

## Questions for the PM

Each has a proposed answer drawn on its map. "Before" names the first ticket that needs the ruling.

| # | Map | Question | Proposed answer | Before |
|---|---|---|---|---|
| 1 | First launch | Roadmap §4.3 creates the guest at first launch; BE-10 stores nothing for a player under 13. When is the guest created? | Once the age screen passes, in the background while interests are picked | BE-10 |
| 2 | First launch | May a refused birth year be entered again? | No: the answer is kept on the device. Counsel to confirm (O-7) | DS-05 |
| 3 | First launch | When is analytics consent first asked in the EU and UK (PRIV-04)? | On first arriving at Today; never before the first question | DS-05 |
| 4 | First launch | Is the first quiz timed? Standard is the default mode (PLAY-02). | Untimed for this one quiz: it saves the 3 s intro and suits a first try | DS-05, FE-10 |
| 5 | First launch | What happens when the first quiz cannot be fetched: slow network, or an offline first launch? | Starter questions ship in the app, so the first quiz never waits on the network. Without them, an error state with Try again | BE-10 |
| 6 | First launch | ONB-08 restores progress on a new device, but ONB-01 offers sign-in only at step 7. How does a returning player get in? | A quiet "I have an account" link on Welcome that skips steps 3 to 7 | DS-05 |
| 7 | Daily loop | "Completed" and "next unlock" are both true from completion until 00:00 (DLY-04). When does the card change? | Completed until the player leaves Today; from the next visit that day, a compact card that leads with the countdown and keeps the score. §12.9 calls this state "locked (countdown)" | DS-04 |
| 8 | Daily loop | A daily still being played when its date ends: can it be finished, and which day is credited? | It can be finished, and it counts for the day it was started. OFF-04 reads as the day it was finished | ENG-03, BE-06 |
| 9 | Daily loop | XP-03 says the player chooses the daily goal, but neither ONB-01 nor Settings (§7.11) offers the choice. Where, and what is the default? | Casual by default (one daily meets it); changed from the goal ring and in Settings, Play | DS-04 |
| 10 | Session | §10.2 sends FAILED to `error` and gives `error` no exits. | Try again returns to `loading`; Close goes back to where the session was opened | DS-04 |
| 11 | Session | Does a timed question keep counting while the exit confirmation is open? | No: the confirmation pauses the session as the background does. The question is covered and the pause time is logged | DS-04 |
| 12 | Session | PLAY-07 keeps only non-competitive sessions; §10.6 lets any Tier B session resume until `expiresAt`. What does leaving a challenge do? | It resumes until it expires, with the pause time logged, as the daily does | DS-07 |
| 13 | Results | Which quiz does Next quiz start (RES-02)? | The other daily if it is unplayed today; otherwise one from the player's interests | DS-04 |
| 14 | Results | What does the player see when validation changes the XP or the streak shown optimistically (STK-02, XP-04)? | XP settles without comment; a streak that changes gets one plain line on Today, with no alert | DS-04 |
| 15 | Challenge | CHL-05 gives Rematch and Challenge back one tap each and says no more. How do they differ? | One action with two names: Rematch for the player who sent the first challenge, Challenge back for the one who received it. A fresh quiz from the same topic; whoever taps plays first | DS-07 |
| 16 | Account | After "Not now", when may Save your progress return? Is "first challenge" the first sent or the first finished (ONB-03)? | Each of the three moments prompts once; never twice in one day; first challenge means the first one sent | DS-05 |
| 17 | Account | May a guest change the generated username, or only a signed-in player (ONB-07, ONB-02)? | A guest may, in Settings, Account; choosing one is also offered after sign-in | DS-05 |
| 18 | Account | The sign-in already belongs to a player with progress, and this device's guest has progress too (ONB-05, ONB-08). Merged, replaced, or asked? | The account wins and the guest's days and XP are merged in where the ledgers allow. The player is told, not asked | DS-05, BE-16 |
| 19 | Account | What does Sign out do (§7.11)? | A sheet says progress stays saved on the account. Local data is cleared and the app returns to Welcome | DS-05 |
| 20 | Account | Deletion: can a guest delete their data? What does an opponent then see in a shared challenge? At once, or after a grace period? | Guests can. The opponent keeps the result with the name removed. At once, as the alert says | DS-05, BE-17 |
| 21 | Notifications | Which moments count as "relevant" for the re-offer (NTF-01)? | A streak milestone, the first challenge sent, a freeze that has just saved the streak | DS-05 |
| 22 | Notifications | What is the "typical play time" of a new player (NTF-03)? | The time of day of the first quiz, kept outside quiet hours; shown on the primer and changed in Settings, Notifications | DS-05 |
| 23 | States | Does the timer wait for question media that is slow to arrive (§10.3, §10.7)? | Yes, up to a short ceiling; then the question shows with the media's text alternative | DS-04 |

Does any of these block a flow? No. Each flow is drawn through the proposed answer to an End node, so DS-02 and DS-03 can go on.

What they do hold up:

- DS-04 needs rulings on 7, 9, 10, 11, 13, 14 and 23 before those artboards are drawn.
- The 30-second requirement cannot be called met until 4 and 5 are ruled and the flow is timed.
- 5, 12 and 18 each have two readings that lead to different products. They are worth a grilling session, not a quick ruling.

## Points where the spec and the roadmap disagree or leave a gap

Neither file was changed. These are for the PM.

1. §10.2's `paused` row names only practice and Relaxed; §10.3 pauses Standard too.
2. §10.2 sends FAILED to `error`, which has no row of its own.
3. PLAY-07 limits resuming to non-competitive modes; §10.6 allows it for any session that is not Tier A, until `expiresAt`. §10.6 also says the Global Daily is the only session saved, where PLAY-07 and §9.1 item 6 expect more.
4. Roadmap §4.3 creates the guest at first launch; BE-10's done-when stores nothing for a player under 13.
5. XP-03 makes the daily goal the player's choice, but no screen in ONB-01 or §7.11 offers it.
6. RES-02 lists no way to leave the results.
7. ONB-08 has no entry point before step 7 of ONB-01.
8. DLY-04 gives the daily card four states; the `DailyCard` row of §12.9 lists three and leaves out "in progress". DS-03 will draw all four.

## Checks run

- Each map was rendered in headless Chrome at its own size, with Figtree loaded, and looked at whole and at full size where it was edited.
- A script checked every map for text outside its card, text blocks that overlap, connectors that cross a card, and anything outside the artboard. It found two overlaps and one short arrow in the drafts; all three are fixed and the eight maps now pass.
- A second script checked that every card touched by an arrow can reach an End node: first launch 23 cards, 24 arrows, 4 Ends; daily loop 15, 18, 1; session states 30, 27, 8; results 23, 25, 6; challenge 23, 24, 4; account 26, 23, 7; notifications 23, 22, 7. No dead ends. The states map is a matrix of 24 cells and has no flows.

## Not done or not verified

- The 30 seconds is an estimate, not a measurement.
- The maps were checked as rendered HTML, not inside the canvas editor.
- The maps are diagrams for the team: they were not drawn for the largest text size or a screen reader, though each connector carries a text label.
- The four choices from DS-01 that wait for the PM's ruling are unchanged.

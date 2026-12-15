# 0117. Who takes a challenge, what decides it, how a first launch from a link starts, and where Report and Block live

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-15 |
| **Ticket** | `DS-07` (issue #53) |
| **Requirements** | CHL-01, CHL-02, CHL-03, BDG-01, ONB-01, ONB-06, SAFE-01, SOC-03, PRF-04, NTF-02, §12.9 |

## Context

DS-07's plan (`docs/plans/DS-07.md` §9) found six questions where the spec could be drawn two ways. Three were grilling questions for the owner; the owner answered them on 2026-12-14. The PM ruled the other three the same day.

1. **Who can accept a challenge (q1).** In the MVP a first challenge goes by link to someone the app does not know (friends are V1). DS-03's waiting card named an opponent before anyone had opened the link. Shared in a group chat, the challenge could be accepted by one person or by everyone.
2. **What decides a challenge (q2).** CHL-01 compares "score, time", and §12.9's `ChallengeCard` has no draw.
3. **A first launch from a challenge link (q3).** ONB-01's order is the owner's, and the age screen can never be skipped (ONB-06).
4. **Where Report and Block live (q4).** SAFE-01 asks for Report on a user's profile, and SOC-03 for Block, but other players' profiles are V1 (PRF-04).
5. **Profile visibility (q5).** §7.11's Privacy group lists profile visibility as MVP, but no one can see another player's profile until PRF-04 (V1).
6. **Notification channels (q6).** NTF-02 lists five MVP channels: Streak reminders, Challenges, Friends, Events and Product news, but friends arrive in V1 and events in V2.

## Decision

1. **One person takes a challenge: the first to accept it**, by tapping Play challenge on the landing its link or code opens. Until then the sender's card reads "Waiting for someone to accept"; then it names the player who accepted. Anyone who opens the link or code later sees "Someone already took this challenge" and can play the quiz on their own, as an ordinary quiz.
2. **Points decide; equal points is a draw.** Points already hold the speed bonus, and D13 keeps the timer setting fair. `ChallengeCard` gains a **draw** state. A draw does not count toward the challenge badges (BDG-01). Time is shown on the comparison but breaks no tie.
3. **A first launch from a challenge link shows the age screen first, then the challenge's landing.** The challenge takes the place of the interests step and the first quiz (ONB-01 steps 3 and 4), and its results lead to the notification primer as step 4's do. "Not now" on the landing goes on with onboarding at the interests step, and the challenge waits under "Your turn".
4. **Report on a player and Block (player) go in the More options menu of the challenge landing and the comparison**, the two MVP screens that show another player. When other players' profiles arrive (PRF-04, V1), Report goes on them too, as SAFE-01 asks.
5. **Profile visibility is V1, with PRF-04.** Until other players' profiles exist there is nothing for it to hide, so Settings, Privacy has no such row in the MVP.
6. **The MVP has three notification channels: Streak reminders, Challenges and Product news.** Friends (V1) and Events (V2) have nothing to send until their features arrive, so their channels and their switches in Settings, Notifications come with them.

Spec amendments, version 1.8: CHL-01 (who takes it, what decides it), BDG-01 (a draw is not a win), ONB-01 (the first launch from a link), SAFE-01 (where Report and Block live until profiles), §12.9 (`ChallengeCard`: waiting for someone to accept, draw), §7.11 Privacy (profile visibility is V1), NTF-02 (three MVP channels).

## Consequences

- The metric "challenges accepted ÷ sent" (§3) counts one acceptance per challenge.
- BE-15 stores one opponent per challenge, set atomically by the first accept; a second accept gets "taken". It returns the same answer for a code that does not exist and for a blocked sender (DS-07 question 13).
- FE-17 draws the draw state, the taken landing and the waiting copy from DS-07 boards 1, 2, 5 and 6. DS-03's own ChallengeCard board does not yet show the draw state; that change is a proposed ticket.
- A challenge from a group chat reaches one player. A sender who wants several opponents sends several challenges.
- Rejected: everyone who opens the link plays it (a leaderboard per link), because it changes the comparison from 1v1 to a list and the metric to a ratio over many; keeping ONB-01 whole and holding the challenge on Today until after the first quiz, because it delays the reason the player installed the app.

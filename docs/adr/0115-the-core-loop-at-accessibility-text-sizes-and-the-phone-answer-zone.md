# 0115. The core loop at accessibility text sizes, and the answer zone on phones

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-14 |
| **Ticket** | `DS-04` (issue #50) |
| **Requirements** | §9.1, §9.2, PLAY-02, D13, DLY-06, A11Y-03, A11Y-08, DLY-04; design standards 1.3 and 1.6; DS-04 critique findings 1, 2 and 3 |

> Partly superseded by ADR 0137 (2026-12-22): Today has no "Your turn" row and no header. The session's rules and the Untimed default stand. It takes effect with the ticket that builds the new Today.

## Context

DS-04 drew Today and the quiz session at the largest text size (iOS AX5, Android 200%) and its critique found three places where the spec as written could not be drawn. The owner answered two as grilling questions on 2026-12-13; the PM had ruled the third on DS-04's plan (question 12) the same day, and no ADR or spec line recorded it. On 2026-12-14, after the review of PR #165, the owner changed the session's default from Relaxed to the Untimed setting and kept the Android threshold.

1. **The session.** §9.2 pins the answer zone and scrolls the question above it. At the largest text the answers alone are taller than the screen: 1,544 dp for four `image_choice` tiles, 725 dp for an `ordering` list, 988 dp for long text answers, on a 915 dp screen. A pinned zone then scrolls inside itself, under a clock.
2. **Today.** §9.1 puts "Your turn" above the Global Daily card. At the largest text an open challenge card pushed the card's primary to 1,092 dp, off the first screen, which fails design standards 1.3.
3. **Phones.** §9.2's diagram shows an answer zone of about 55% and letters A to D on the answers, and §9.1 lists the header as a module. DS-01's redraw, carried through DS-03, has no letters, a zone of about half, and the native header.

## Decision

At accessibility text sizes the question screen is one page that scrolls, question first, and the timer setting defaults to Untimed (D13) unless the player has chosen a timer setting; and "Your turn" closes to a one-line title row above the Global Daily card, which a tap opens in place. On phones the answer zone takes about half the screen, answers carry no letters, and Today's header is the native header with the streak and the avatar as its bar items.

- "Accessibility text sizes" means the iOS accessibility content sizes (AX1 to AX5) and, on Android, a font scale of 1.5 or more (the owner kept this threshold on 2026-12-14; FE-04 checks it on devices).
- The default is the Untimed setting of D13, not Relaxed (PLAY-02). The clock is hidden and no question times out, but scoring does not change: a correct answer still earns the speed bonus for the time left on the Standard limit, and none after it, as in ONB-01's first quiz. A player at these sizes is therefore not ranked lower in the DLY-06 percentile, a challenge or a league.
- It applies wherever the timer setting applies: a Standard quiz, a Practice replay that has a clock, the Global Daily, the Daily 5 and an async challenge (all Tier B, §10.1). It does not apply to Relaxed, which has no clock, nor to a live event or a real-time 1v1 (Tier A), whose server sets the timing and which says in advance when it is timed-only (A11Y-08).
- The default holds only while the player has not chosen a timer setting in Settings (§7.11). Choosing Standard or Extended time there gives the same scrolling page with the clock. The play mode is unchanged: Standard stays the default mode (PLAY-02).
- Where "Your turn" holds Today's one primary, because the Global Daily card has nothing to play, it stays open.
- The result card of `explaining` keeps §9.2's rule at every size: it scrolls above the pinned Next question.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Session A: hold the answer zone at the bottom and let it scroll inside itself (drawn in DS-04's first fix round, 514 dp) | Two scrolling regions, and a player scrolls a 514 dp window under a clock |
| Session B: start in Relaxed (PLAY-02) unless the player has chosen a play mode (this ADR's first draft, 2026-12-13) | Relaxed earns no speed bonus, so a player at a large text size would score fewer points than a Standard player with the same answers and rank lower in the DLY-06 percentile. Rejected by the owner on 2026-12-14 |
| Session C: `image_choice` as rows with a picture about 112 dp wide | Changes DS-03 8.2, and makes the picture small for the low-vision player it is meant to serve |
| Today B: the Global Daily card first at accessibility sizes | Changes §9.1's order for some players; a challenge that is about to end would sit under the card |
| Today C: accept the scroll and change design standards 1.3 for Today | The primary is a screen down for exactly the players the rule protects |
| Phones: draw §9.2's 55% zone and letters | Letters have no job on a touch screen and cost width at large text; the hardware-keyboard path shows key hints 1 to 4 in their place (DS-04 16.5). The measured zone is 45% for four text answers, and a short question does not need more |

## Consequences

- Spec §9.1, §9.2 and PLAY-02 carry the accessibility-size rules and the native header (amended in the same pull request, Appendix D).
- A player at an accessibility text size scores the same points, XP and percentile as any other player who answers at the same moments (D13); the completion carries `timed: true` (ADR 0084), and BE-06 needs nothing new.
- FE-03 resolves the default timer setting from the text size at session start, not mid-session: a size change during a quiz changes the layout only.
- FE-04 builds one scroll container for the question screen at these sizes, and the pinned answer zone below them.
- DS-04's largest-text frames show no timer and score as Standard (§10.5). The uncapped TimerBar seconds line of DS-03 9.1 is for a player who picks the Standard timer at these sizes; DS-04 does not draw it.
- Revisit if the prototype sessions (ADR 0078) show players at these sizes looking for the clock.

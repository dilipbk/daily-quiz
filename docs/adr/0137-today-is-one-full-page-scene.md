# 0137. Today is one full-page scene with a single button

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-22 |
| **Amended** | 2026-12-23, DS-14 (issue #228): decision 8 gains the loss and the draw, as the owner approved them that day ("Yes, use them"), says when the line names what is next, returns to the headline the day has, and covers a result that syncs later. Decision 12 is new: the owner ruled that nothing urges a player to keep a streak the day has already credited. The owner also approved that a late result shows once when it syncs, and the First day exception ("go ahead"). Four points are the PM's: that a late result comes before the news of a corrected streak, that the line of decision 12 also replaces yesterday's percentile, that an Occasional player gets it too, and that a late result waits until Today has loaded. |
| **Amended** | 2026-12-23, FE-30 (issue #227): decision 9 follows the owner's ruling of that day. "At risk" waits for any session that credits the streak, not for the Global Daily alone, so a finished Daily 5 turns it off. |
| **Amended** | 2026-12-23, FE-30 (issue #227): decision 7 says how Android's bar looks over Today in high contrast. This is the PM's decision. The drawn outline fell to 1.2:1 on some subjects, and the drawn fills took some labels under the design system's own 7:1 for high contrast. |
| **Ticket** | none (the owner's decisions of 2026-12-22, made on the "Octoday home, from zero" canvas) |
| **Requirements** | §9.1, §9.4, §12.1, §12.2, §12.8, §12.9, DLY-03, DLY-04, DLY-05, D5-01, CHL-03, PLAY-07, STK-04, XP-03, A11Y-04, A11Y-05, A11Y-06; supersedes ADR 0115, 0132 and 0133 in part; builds on ADR 0136 |

## Context

The owner asked for Today to be redesigned from zero, keeping only the design tokens. Their words for the old one: stacked cards, dull.

The first new version put the Daily 5 and a friend's challenge on two cards between Play and the tab bar. The owner rejected it: every button wanted attention and the bottom was dense. A second version, one button and a line of text on plain sand, was rejected as unattractive. The owner then suggested letting the artwork fill the page, with the buttons inside it, and asked for the idea to be checked.

- Royal Match and Pokémon GO fill the screen with a picture and place extra choices in it as small objects. Finch continues its character's world behind its list. NYT Games uses equal cards, which suit a catalogue. These come from one screenshot of each app, some from 2024.
- Apple advises running [content edge to edge](https://developer.apple.com/videos/play/wwdc2025/356/) behind floating controls, and warns that [too many prominent buttons](https://developer.apple.com/design/human-interface-guidelines/buttons.md) slow a decision.
- In a blur test of our own drawings, the two cards stood out almost as much as Play. In the full-page version only Octo and Play do.

## Decision

1. **Today is one picture from top to bottom.** Octo holds the day's eight questions. There are no cards and no bands of colour behind controls.
2. **Play is the only thing drawn as a button.** It keeps one place, just above the tab bar. After the Global Daily it takes, in order: a friend's challenge, the Daily 5, an unfinished quiz, Find another quiz. For a Returning player the Daily 5 comes first, as ADR 0136 decided.
3. **At most two other things lie on the seabed**, each a labelled object, a full-size button, and marked with a small black circle like the one on Play. What Octo holds has no such mark: Octo is one touch area, a tap names the nearest thing it holds, and that area stops 8 points before the seabed objects.

   | | Left | Right |
   |---|---|---|
   | Before the Global Daily | The Daily 5, a starfish | A friend's challenge, a letter in a bottle; else an unfinished quiz, a shell |
   | After it | The Daily 5; else an unfinished quiz; else Challenge a friend, an empty bottle. Never what Play already offers | Share, a small score card |

   A First day player sees neither until the Global Daily is finished. A Returning player sees the Global Daily on the left until Play offers it.
4. **An unfinished quiz that has no place on Today is the first row of Explore**, so it can always be reached. Other waiting challenges are counted on Compete's badge.
5. **The daily goal is the sea level, with its number beside it.** It replaces the ring. The number opens the goal picker. When the goal is met the sea covers the page, in the light theme too.
6. **Today has no header bar**, on iPhone too. The streak and the avatar sit on the sky.
7. **On Android the tab bar floats over the scene.** It keeps that shape and place on every tab; on Explore, Compete and Profile it is solid, because no picture is behind it. Over Today in high contrast the bar and the selected tab have no fill, and `today.onSea` draws the bar's outline and the ring round the selected tab. On iPhone it stays NativeTabs, which floats by itself. Play stands 16 points above the bar on both.
8. **After the Global Daily the headline opens the results.** "7 of 8" leads to Review answers, and from there to a Practice replay (DLY-03). After a friend's challenge the headline is "You beat Maya", "Maya won" or "A draw with Maya" (ADR 0117), and opens the comparison. The line under it gives the points, then names what is next only when Play offers the Global Daily or the Daily 5. Octo celebrates after a win, smiles after a loss and grins after a draw; it is never sad. The headline shows once: when the player leaves Today or opens anything, the one the day has returns: "Eight for Tuesday", "7 of 8 today" or "That's today done". While the result waits in the outbox, that headline stays, the line says who won shows after the sync, and Octo smiles. When the result syncs, the challenge headline shows once and is announced: at once if Today is open, otherwise on the next visit, and never before Today has loaded. When the same sync corrects the streak, that news takes the line once the day's own headline is back. A small chevron marks the headline, the streak and the goal when they open something.
9. **"At risk" shows from 6 PM local time** *(tunable)*, when nothing has credited the streak that day, the streak is 2 days or longer, and the player holds no streak freeze.
10. **Octo moves while Today waits**: it breathes, blinks and sways. Only transforms and opacity animate. Under Reduce Motion it is still. Nothing on the seabed loops. Pulling an arm is off while the page can scroll.
11. **Today's colours are semantic tokens** (`today.sky`, `today.sea`, `today.play` and seven more), chosen by the subject of the first question. Each points at an existing primitive.
12. **Once a qualifying session has credited the day, nothing on Today asks the player to save or extend the streak** (STK-01). The flame is lit with the new number in every state. Until the Global Daily is played, the line under the headline is "Today's eight is next, if you want it", in place of the lines about the streak, yesterday's percentile and an Occasional player's topic. A Building player's headline is then "Eight for Tuesday". A First day player is the exception and sees "Same for everyone, under 3 minutes", which explains the Global Daily to someone who has never played it. News of a streak freeze or a corrected streak still comes first.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Two cards under Play | They competed with Play and left five stacked bands at the bottom |
| Play and one line of text | One clear focus, but the owner found it unattractive, and it cut the scene in half |
| Animals as buttons on the seabed | They did worse than the cards in the blur test |
| A third object for an unfinished quiz | Three objects fill the space under Octo, and the density returns |
| Share in the top corner | The owner rejected it; it was also out of thumb reach |

## Consequences

- Some players may not see that the starfish and the bottle can be tapped. A label with a verb and the small black circle are the only signs. The prototype sessions (ADR 0078) must test this.
- Every text and control pair passes A11Y-06 for all 11 subjects in light, dark and both high-contrast themes. The lowest text is a tab label at 4.8:1 (4.5:1 needed), and the lowest control is Play against the seabed at 3.7:1 (3:1 needed). Under simulated colour blindness the lowest are 5.3:1 and 3.1:1.
- The ticket that builds this amends:
  - §9.1: modules become the scene, Play and the seabed; §9.4: Continue is Explore's first row while a quiz is unfinished;
  - §12.1 and `docs/design-standards.md` 1.10: no header on Today on either platform, and Android's bar floats;
  - XP-03: "a ring" becomes "the sea level and its number";
  - §12.2: in Octo's arms a subject has its colour and icon; its label comes on a tap and in the picture's spoken text. This changes the owner's ruling of 2026-12-11 ("always comes with an icon and a label") for Octo's arms only; the owner confirmed it on 2026-12-22 ("Yes, icons only");
  - §12.8 and `docs/design-standards.md` 3.3 and 3.6: Octo's idle is a transform loop at MVP, still under Reduce Motion;
  - §12.9: adds the scene, Play and the seabed object; removes `DailyGoalRing`, and Today's use of `DailyCard` and `ChallengeCard`;
  - `docs/design/tokens.json`: the ten `today` tokens, `motion.idle` (4 s) and `motion.stagger` (60 ms);
  - `docs/design/ds-03-design-system.md`: the three new components and the floating bar. Its §2.3 and §5 already list the new tokens and the values that are not on a scale.
- It supersedes parts of three ADRs, and each carries a note: ADR 0132 decision 3 (`primaryOf`'s order), ADR 0115 (the "Your turn" row and the header items) and ADR 0133 (its header on Today, and its rejection of a floating bar).

### Revisit if

- people in the prototype sessions miss the seabed objects, or launch data shows fewer friends' challenges accepted from Today than from Compete.

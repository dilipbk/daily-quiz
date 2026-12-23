# DS-14: Today after a challenge the player lost or drew

Ticket DS-14, issue [dilipbk/daily-quiz#228](https://github.com/dilipbk/daily-quiz/issues/228). UI designer, 2026-12-23. Decision record: [ADR 0137](../adr/0137-today-is-one-full-page-scene.md), decisions 8 and 12. FE-30 builds it in its step 6.

The design is on the canvas "Octoday home, from zero", version `1798040445-35bd`. The session that owns the canvas drew it, and this ticket changed nothing there. The owner approved both states on 2026-12-23 ("Yes, use them"). That session made the fixes of the first critique after the owner told it "Yes, fix them all", as it reported, and then the corrections of the second.

The independent critique, [ds-14-critique.md](ds-14-critique.md), ran twice. **No blocker or major point is open.** The corrections after the second round are wording, sample numbers and notes, so the designer checked them without a third critique. Section 5 lists what is left.

## 1. The design

The scene, the seabed and Play are those of the win. Only the words, Octo's face and the numbers change.

| | Won, as before | Lost | Drawn |
|---|---|---|---|
| Headline | You beat Maya | Maya won | A draw with Maya |
| Points | 790 points to 640 | 640 points to 590 | 640 points each |
| Octo's face | Celebrates (`done`) | Smiles (`ready`), never sad | Grins (`hello`) |
| Headline, spoken | You beat Maya. See how you both did | Maya won. See how you both did | A draw with Maya. See how you both did |
| Octo, spoken, after today's eight | Octo celebrates. In today's eight: seven right, question 3 wrong. | Octo smiles. In today's eight: … | Octo grins. In today's eight: … |
| Octo, spoken, before today's eight | | Octo smiles, holding today's eight questions: … | |
| Said once on return, focus on the headline | | Maya won. 640 points to 590. 44 XP today. | A draw with Maya. 640 points each. 46 XP today. |
| German | Du hast Maya geschlagen | Maya hat gewonnen | Unentschieden gegen Maya |

- **Who won:** points decide, and equal points is a draw ([ADR 0117](../adr/0117-who-takes-a-challenge-what-decides-it-and-where-report-and-block-live.md)). The winner's points come first.
- **What the line says after the points:**

  | Play offers | The line ends |
  |---|---|
  | The Daily 5 | "Your Daily 5 is next" |
  | Today's eight, not played yet | "Today's eight is next" |
  | Anything else, such as another friend's challenge | Nothing. The line is the points alone |

- **The headline** opens the comparison. It shows once, on the way back from the challenge or after a late sync. When the player leaves Today or opens anything, the headline the day has returns: "Eight for Tuesday", "7 of 8 today" or "That's today done".
- **The result has not synced:** the headline is the day's own, the line is "Who won shows when your result syncs", and Octo has the calm smile, because nobody knows yet who won.
- **The result syncs later:** the challenge headline shows once then, with its line and Octo's face. It shows at once if Today is open, otherwise on the next visit. Focus stays where it is, and "Maya won. 640 points to 590." is announced. The owner approved on 2026-12-23 that a late result shows once when it syncs ("go ahead").
- **Loading, empty, error and slow:** on the way back from a challenge this headline can't meet them. After a sync it waits until Today has loaded. This rule is the PM's; the owner has not seen it.
- **Challenge** on the seabed sends today's eight, also after a friend's challenge. Its spoken label is "Challenge a friend with today's eight".

## 2. What is drawn

| Condition | Lost | Drawn |
|---|---|---|
| Light and dark, 390 wide | `After` | `After` |
| High contrast, light and dark | `AfterContrast` | `AfterContrast` |
| Small phone, 360 by 640, light and dark | `SmallPhones` | `SmallPhones` |
| Largest text, iPhone, light and dark | `LargeText` | `LargeText` |
| Android at 200% text, light and dark | `AndroidText` | `AndroidText` |
| German, 390 wide, light | `German` | `German` |
| German on a small phone, light and dark | `SmallPhones` | `SmallPhones` |
| German at the largest text | Not drawn; the rule on `Rules` covers it | `AndroidText`. `LargeText` shows the win |
| A 14-letter name on a small phone | Not drawn; the same rule | `SmallPhones` |
| Result not synced | `After`, one frame for both | The same frame |
| Daily 5 already done; before today's eight | `After` | Not drawn; the same rule |
| Announcement on return | `Reading` | `Reading` |
| The result syncs later | Not drawn; `Rules` and `Reading` give the words | The same |

## 3. Where the words need more room

**Small phones.** On every phone, Octo and the goal number stay at least 8 points below the words, the goal's second line ends at least 4 points above the wave, and what Octo holds stays 8 points from the seabed objects. Where that doesn't fit, the picture moves down and Octo shrinks. At 360 by 640:

| | Size of the picture | Its top edge |
|---|---|---|
| Neither text wraps | 60% | 17 |
| The line wraps | 52.5% | 59 |
| The headline wraps | 48.5% | 81 |
| Both wrap | 40.5% | 125 |

The sea rises by 34 of the picture's points there before the goal is met, and by 70 at 390 by 844. The 8 points are measured between the letters, not between the text boxes, whose gap is 3 to 6 points. Measured on the frames, the smallest gaps are 8.5 points under the words and 4.2 above the wave.

**The largest text.** The seabed's edge is always 32 points above Play, however many lines Play takes, and Play is always 16 above the tab bar. Long German words have soft hyphens in the headline there, and at no other size: "ge-wonnen", "ge-schla-gen", "Un-ent-schie-den". Tab labels and one Play label have them at every size ("Entde-cken", "Wettbe-werb", "Heraus-forderung"), and they show only when the word doesn't fit. A soft hyphen is never in a spoken label.

## 4. A day that already counts

The owner ruled on 2026-12-23 that lines urging play to save or extend the streak no longer show once the day counts. A day counts as soon as a qualifying session is finished (STK-01): today's eight, the Daily 5, a challenge, or another quiz of five questions or more.

| Before today's eight is played | The day counts |
|---|---|
| Streak | Lit, with the new number, in every state: loading, offline and part way too. No "At risk" tag |
| Line | "Today's eight is next, if you want it". It replaces the lines about the streak, and "You beat 72% of players yesterday" as well |
| First day player | The exception: "Meet today's eight. Same for everyone, under 3 minutes". That line doesn't mention the streak, and it explains the eight to someone who has never seen it |
| Occasional player | The words of a Regular player, in place of "Starts with Science, one of your topics". The days played in the last 7 include today |
| Building player's headline | "Eight for Tuesday" in place of "Make it three days" |
| News of a freeze or a corrected streak | Still comes first, with the lit flame and no "Frozen" tag |
| A milestone | Shows once, on the return that reached it, and not again after the eight |

That the line also replaces yesterday's percentile is the PM's reading of the ruling: the owner approved one line for such a day. The owner approved the First day exception on 2026-12-23 ("go ahead"). The Occasional player's words are the PM's decision.

The line is drawn on `Streaks`, `LargeText` and `German`. Its German words, "Als Nächstes kommen die acht von heute, wenn du willst", have had no check by a German speaker.

## 5. Open points for the builder

- **One sync can bring a challenge result and correct the streak** (D6 in the critique). The PM's decision: the challenge headline and its points come first, then the corrected streak's line when the headline goes back to the day's own. Not drawn, and `Rules` doesn't say it.
- **The German words** have had no check by a German speaker.
- **On a real small phone,** check the ✓ and ✕ on what Octo holds when both German texts wrap: they are about 8 points wide there (N6).

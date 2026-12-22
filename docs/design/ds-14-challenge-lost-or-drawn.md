# DS-14: Today after a challenge the player lost or drew

Ticket DS-14, issue [dilipbk/daily-quiz#228](https://github.com/dilipbk/daily-quiz/issues/228). UI designer, 2026-12-23. Decision record: [ADR 0137](../adr/0137-today-is-one-full-page-scene.md), decision 8. FE-30 builds it in its step 6.

The design is on the canvas "Octoday home, from zero", version `1797964825-5c08`. The session that owns the canvas drew it, and the owner approved it on 2026-12-23 ("Yes, use them"). This ticket checked it and changed nothing on the canvas. The independent critique, [ds-14-critique.md](ds-14-critique.md), has five open blockers. Each has a recommended fix that waits for the owner's yes, so FE-30 should not build from this version until the canvas has them.

## 1. The design

The scene, the seabed and Play are those of the win. Only the words, Octo's face and the numbers change.

| | Won, as before | Lost | Drawn |
|---|---|---|---|
| Headline | You beat Maya | Maya won | A draw with Maya |
| Line under it | 790 points to 640. Your Daily 5 is next | 640 points to 590. Your Daily 5 is next | 640 points each. Your Daily 5 is next |
| Octo's face | Laughs (`done`) | Smiles (`ready`), never sad | Grins (`hello`) |
| Headline, spoken | You beat Maya. See how you both did | Maya won. See how you both did | A draw with Maya. See how you both did |
| Octo, spoken | Octo celebrates. Seven right, question 3 wrong. | Octo smiles. Seven right, question 3 wrong. | Octo grins. Seven right, question 3 wrong. |
| German | Du hast Maya geschlagen | Maya hat gewonnen | Unentschieden gegen Maya |

- **Who won:** points decide, and equal points is a draw ([ADR 0117](../adr/0117-who-takes-a-challenge-what-decides-it-and-where-report-and-block-live.md)). The winner's points come first.
- **The headline** opens the comparison. It shows once, on the way back from the challenge. Then "7 of 8 today" returns.
- **Daily 5 already done:** the line is the points alone.
- **The result has not synced:** the headline stays "7 of 8 today" and the line is "Who won shows when your result syncs".
- **On return**, focus goes to the headline and a screen reader hears "Maya won. 640 points to 590. 44 XP today."

## 2. What is drawn, written or missing

| Condition | Lost | Drawn |
|---|---|---|
| Light and dark, 390 wide | Drawn (`After`) | Drawn (`After`) |
| High contrast, light and dark | Missing | Missing |
| Small phone, 360 by 640, light and dark | Drawn (`SmallPhones`) | Drawn (`SmallPhones`) |
| Largest text, iPhone, light and dark | Drawn, top of the page (`LargeText`) | Drawn, top of the page (`LargeText`) |
| Android at 200% text, light and dark | Missing | Drawn, top of the page (`AndroidText`) |
| German, 390 wide, light | Drawn (`German`) | Drawn (`German`) |
| German on a small phone | Missing | Missing |
| German at the largest text, iPhone and Android | Missing | Missing |
| A long player name | Missing | Missing |
| Result not synced; Daily 5 already done | Written (`Rules`) | Written (`Rules`) |
| Headline and Octo, spoken | On every frame | On every frame |
| Announcement on return | Written (`Reading`) | Missing |

## 3. Does it fit where nobody drew it

Test frames were made from the canvas's own frames with the approved words, and measured in headless Chrome. They are not on the canvas. A browser is not a phone, so FE-30 checks these again in the app.

| Where | Result |
|---|---|
| Lost, Android at 200% | Fits. The headline takes two lines, the points line two |
| German, iPhone at the largest text | Lost and drawn fit, and the points line scrolls. Play takes three lines, and the seabed's edge stays above it if the seabed grows with Play and with the two-line tab labels. The win breaks as "geschlage / n" |
| German, Android at 200% | Fails. The words break with no hyphen: "gewonn / en", "schiede / n", "geschla / gen". Soft hyphens fix all three: "ge-wonnen", "Un-ent-schie-den", "ge-schla-gen" |
| German, 360 by 640 | Fails with the picture where `SmallPhones` puts it: headline and line both take two lines, and the words run over Octo and "48 XP". The words need 53 more units of height than one line of each |
| A 14-letter name, 360 by 640 | Fails the same way: the headline wraps, and the points line touches "48 XP" |

In both small-phone cases the fix is one rule: the picture moves down, and Octo shrinks, until Octo and the goal number are 8 units clear of the words and the goal's second line is 4 units clear of the wave, whichever of the headline and the line wraps. `Rules` names only the line. In a test frame the longest German words then fit, with Octo at two thirds of its small-phone size.

Two lines are also wrong in some cases on an ordinary day: "Your Daily 5 is next" when Play offers another friend's challenge, and "7 of 8 today" when the day is finished. See D3 and D4 in the critique.

## 4. A day that already counts

The owner ruled on 2026-12-23 that lines urging play to save or extend the streak no longer show once the day counts. The line is then "Today's eight is next, if you want it", with the streak lit. The canvas gets this after the critique, so the old lines are not findings here.

**Does the new line fit?** Tested in the same way, with 48 XP, the tightest case.

| Where | Result |
|---|---|
| 360 by 640 | Fits on one line, 9 units clear of "48 XP" |
| Largest text, iPhone | Fits on three lines, above the seabed |
| Android at 200% | Fits on two lines, above the seabed |
| German, 390 wide | Wraps to two lines, as the points line does |
| German, 360 by 640 | Headline and line both wrap, so it needs the rule in section 3 |

The German words are not approved yet. The test used "Als Nächstes kommen die acht von heute, wenn du willst".

**Other lines that would be wrong or out of place on such a day:**

| Line or picture | Board | Why | Recommendation |
|---|---|---|---|
| "Make it two days" | `Words` | The form of "Make it three days" for a one-day streak | Remove it with the other |
| No headline for a Building player | `Building` | "Make it three days" goes, and the ruling names only a new line | "Eight for Tuesday", as the other players have |
| "Your Daily 5 is next" after a challenge played before today's eight | `After`, `Rules` | Play offers today's eight then, not the Daily 5 | "640 points to 590. Today's eight is next" |
| "7 of 8 today" returns after the challenge headline | `Rules` | There is no score yet | Back to the headline that was there, "Eight for Tuesday" |
| "Seven right, question 3 wrong", spoken after a challenge | `After` | There are no answers yet | The spoken text of the eight still to play |
| "Three-day streak. First freeze earned", "Seven-day streak. New badge earned" | `AfterKinds`, `Streaks` | The Daily 5 reached the milestone, so after the eight it is old news | Show it on the return that reached it, never again |
| "Your streak is over. It was updated when your last result synced" | `Words` | The day counts, so the streak is 1 day | Use the form that is already there, "Your streak is 1 day. It was …" |
| The unlit flame and the lower number | Every board before the eight | The day counts | Lit, with the new number, in every state: loading, offline and part way too |

"A freeze covered yesterday" and "You beat 72% of players yesterday" stay true.

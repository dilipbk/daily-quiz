# 0136. Today sorts players into five types by habit, and never moves its layout

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-22 |
| **Ticket** | none (the owner's decision of 2026-12-22, made on the "Octoday home, from zero" canvas) |
| **Requirements** | §3 (weekly active days), §9.1, STK-01, STK-03, STK-04, STK-06, DLY-01, D5-01; ADR 0132 |

## Context

Today shows everyone the same screen. A first-time player meets modules they can't use yet, and a player back after two months meets a streak of zero. The owner asked whether Today should differ by kind of player, and asked for the reason to be checked first.

- Duolingo sorts its users into [seven states by how recently they were active](https://blog.duolingo.com/growth-model-duolingo). Keeping current users moved its daily users [five times more](https://www.lennysnewsletter.com/p/how-duolingo-reignited-user-growth) than the next best measure.
- Its returning users were about [20% less likely](https://blog.duolingo.com/back-from-the-brink-what-duolingo-learned-about-its-resurrected-users) than new users to stay for 7 or 14 days (2017).
- People find things faster when they [stay in place](https://www.dcs.gla.ac.uk/~rod/publications/NorMur16a.pdf) (2016, 12 participants).
- We found no public test that shows a home per player type raises retention.

Octoday has not launched, so there is no player data to set the limits from.

## Decision

Each player has one **player type** a day, worked out from their days played. A day played is a local date credited with a qualifying session (STK-01, STK-03). The first rule that fits wins.

| Player type | Rule | What Today does |
|---|---|---|
| First day | Has never finished a Global Daily, and has fewer than 7 days played | Offers one thing, the Global Daily. The Daily 5 and challenges wait until it is finished |
| Building | Has fewer than 7 days played, and played today or yesterday | Names the next streak milestone and the streak freeze it earns |
| Regular | Played on 4 or more of the last 7 days | Shows the streak, yesterday's percentile and a waiting challenge |
| Occasional | Played in the last 30 days | Shows days played in the last 7 in place of the streak, a topic they chose, and a quiz they left open |
| Returning | Last played more than 30 days ago | Welcomes them back, shows their best streak, and makes the Daily 5 the primary, before the Global Daily |

- The type changes the words, the mascot's mood, the modules and, for Returning, the primary. It never changes the layout, the place of the primary button, the tabs or the Global Daily's questions (DLY-01).
- It is worked out once per local date and holds until the next, so Today never rearranges while someone is looking.
- The limits (7 days, 4 of 7, 30 days) are *(tunable)*.

## Alternatives considered

| Alternative | Why not |
|---|---|
| One home for everyone | It tells a new or returning player about a streak they don't have |
| Types by who people are (§4: student, home cook, scientist) | That changes which questions suit them, which interests and the Daily 5 already handle. It says nothing about what they need from Today |
| Duolingo's seven states | Three of them describe people who are not in the app, so Today never meets them |
| A different layout per type | It costs people the place they learned, and each layout needs its own design and tests |

## Consequences

- The server already stores what the rules need: `streak_days`, the best streak and finished dailies. No new personal data is collected.
- `primaryOf` (ADR 0132) gains the player type as an input, because Returning puts the Daily 5 first.
- §9.1 doesn't change yet. The ticket that builds this amends it, together with the redesigned Today.
- The canvas says "2 days this week" for a count over the last 7 days. That ticket settles the words.
- "Fewer than 7 days played" was added to First day after the owner's choice. Without it, someone who plays only Explore quizzes would stay on First day for good.

### Revisit if

- launch data shows that a type's players don't come back within 7 days more often than before, or that almost nobody falls into one of the types.

# 0116. Explore and quiz detail at MVP

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-15 |
| **Ticket** | `DS-06` (issue #52) |
| **Requirements** | PLAY-01, PLAY-02, EXP-01, EXP-03, EXP-04, CRT-01, L10N-04 |

## Context

Drawing Explore and quiz detail for DS-06 found four places where the spec could be read more than one way, or could not be built at MVP as written:

1. **Creator and rating (PLAY-01).** PLAY-01 lists creator and rating among quiz detail's facts. The catalogue's quiz (ADR 0114, `packages/contracts/src/areas/content.ts`) carries neither field. All MVP content is curated (D7), so the creator would be the same on every quiz. Players make quizzes only from V1 (CRT-01), and search covers creators only from V2 (EXP-03). The spec has no feature for players to rate a quiz, and "rating" could also be read as the quiz's Glicko difficulty, which the detail already shows as Easy, Medium or Hard.
2. **Interest chips (EXP-01).** EXP-01 puts interest chips on Explore but does not say what picking one does.
3. **The language filter (EXP-04).** EXP-04 lists language among the MVP filters. At MVP the catalogue has one content language; a player chooses content languages only from V1 (L10N-04).
4. **Replaying a completed quiz (PLAY-02).** PLAY-02 lists Standard, Relaxed and Practice as three play modes. Read one way, a completed quiz offers all three; read the other way, its replay is Practice and nothing else. The two readings give different screens and different XP.

The owner answered 1 and 2 in grilling on DS-06's plan (questions 1 and 2, 2026-12-14). The PM accepted the plan's answer to 3 (question 3) and ruled on 4 after the design critique (2026-12-15).

## Decision

1. **No creator and no rating at MVP.** Quiz detail shows title, cover, domain and topic, question count, estimated duration, difficulty and question types. Creator and rating move to V1, with creator tools (CRT). Here "rating" means how players rate a quiz, not its difficulty. PLAY-01 is amended to say this.
2. **Interest chips filter the collections.** The chips on Explore home are a single-select filter row: the player's interests first, then the other domains, and "All". Picking a domain filters the collections on Explore home to that domain's quizzes; "All" clears the filter. The category grid does not change. If no collection holds a quiz of the picked domain, the collections collapse, a line says so and one action opens that domain. The app filters the collections it has already loaded, by each quiz's domain, so no request or contract field is added.
3. **No language filter while there is one content language.** The filters are duration, difficulty and question types. Language joins them when players can choose content languages (L10N-04). EXP-04 is amended to say this.
4. **A completed quiz's replay is Practice.** Quiz detail offers the choice of Standard or Relaxed only on a first play. A completed quiz offers Practice as its primary action, with no mode choice. Practice is timed like Standard, under the player's timer setting (D13, ADR 0115), and earns half XP, rounded down (§6.4); a replayed daily earns none (DLY-03).

## Alternatives considered

- **A fixed "By Octoday" creator line.** It needs no data, but it tells the player nothing.
- **Chips that also filter the category grid.** The grid would lose domains and stop being the way to every domain; the chips would then duplicate the grid's own cards.
- **A language filter with one option.** It is a control that can never change the list.
- **Standard or Relaxed on a replay too.** A Relaxed replay would need its own XP rule beside Practice's half, and a completed quiz would show three choices before its primary.

## Consequences

- DS-06's quiz detail boards (11 and 12) end the list of facts at question types. FE-15 builds no creator or rating slot, and the catalogue contract needs no new fields for MVP.
- When V1 adds creator and rating, the CRT tickets decide whether a rating is shown, and add both fields to the contract and to the detail.
- FE-14 filters Explore home's collections in the app; the API needs no domain filter on collections.
- The filter sheet gains a language group with the V1 ticket that adds content languages (L10N-04).
- Quiz detail's primary depends on the player's sessions for that quiz: Play quiz, Continue quiz or Practice (FE-14, FE-15).

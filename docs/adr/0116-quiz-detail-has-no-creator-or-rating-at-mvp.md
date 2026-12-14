# 0116. Quiz detail has no creator or rating at MVP

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-14 |
| **Ticket** | `DS-06` (issue #52) |
| **Requirements** | PLAY-01, PLAY-02, CRT-01, D7, EXP-03 |

## Context

PLAY-01 listed creator and rating among quiz detail's facts. Drawing quiz detail for DS-06 found three problems with that:

- The catalogue's quiz (ADR 0114, `packages/contracts/src/areas/content.ts`) carries neither field.
- All MVP content is curated (D7), so the creator would be the same on every quiz. Players make quizzes only from V1 (CRT-01), and search covers creators only from V2 (EXP-03).
- The spec has no feature for players to rate a quiz. "Rating" could also mean the Glicko difficulty, and the detail already shows that as Easy, Medium or Hard.

The plan put this to the owner as a grilling question (DS-06 plan, question 1). The owner answered on 2026-12-14.

## Decision

At MVP, quiz detail shows title, cover, domain and topic, question count, estimated duration, difficulty and question types. It shows no creator and no rating. Both come in V1 with creator tools (CRT). PLAY-01 is amended to say this. The play mode (Standard or Relaxed) and Practice for a completed quiz are also chosen on quiz detail (PLAY-02, DS-06 plan question 8).

## Consequences

- DS-06's quiz detail boards (11 and 12) end the list of facts at question types. FE-15 builds no creator or rating slot.
- The catalogue contract needs no new fields for MVP.
- When V1 adds them, the CRT tickets define what "rating" means (a player rating or a quality score) and add both fields to the contract and to the detail.
- We rejected a fixed "By Octoday" line. It needs no data, but it tells the player nothing.

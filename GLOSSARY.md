# Glossary

The words this project uses, as `docs/spec.md` (Appendix A and the sections cited) and `docs/roadmap.md` define them. Use these terms in tickets, tests and code; the spec wins where a definition differs.

| Term                       | Meaning                                                                                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Session**                | One play-through of any source: quiz, daily, challenge, review or live.                                                                                                                         |
| **Global Daily**           | The single daily set that is identical for every user.                                                                                                                                          |
| **Daily 5**                | The personalized daily set of 5 questions.                                                                                                                                                      |
| **Qualifying session**     | A session that extends the streak (STK-01).                                                                                                                                                     |
| **Streak freeze / repair** | Automatic protection for a missed day / paid restoration after a break.                                                                                                                         |
| **Cohort**                 | A group of up to 30 users competing in a weekly league.                                                                                                                                         |
| **Ghost**                  | A recorded run by a real player, used as an opponent.                                                                                                                                           |
| **Integrity tier**         | Where grading and timing are trusted: A is the server, B is the device with server validation (spec §10.1).                                                                                     |
| **Mistakes deck**          | The user's missed questions, resurfaced with spaced repetition.                                                                                                                                 |
| **Knowledge Map**          | A visualization of the user's mastery across domains.                                                                                                                                           |
| **Block (content)**        | A structured piece of question content: paragraph, math, code, image, audio, quote or list (spec §11.3).                                                                                        |
| **Outbox**                 | The local queue of results waiting to sync.                                                                                                                                                     |
| **Completion**             | What the app sends when a session ends. The API re-grades it and credits the XP and streak-day ledgers (roadmap §4.3).                                                                          |
| **Session snapshot**       | The session's immutable copy of its questions, which the API grades the completion against (roadmap §4.3, ADR 0024).                                                                            |
| **Image budget**           | The most the deployed API image may weigh: its accepted size plus 25 MB (ADR 0090). _Avoid:_ image limit, size cap.                                                                             |
| **Accepted size**          | The amd64 size of the API image as last approved in review; the image budget is set from it (ADR 0090).                                                                                         |
| **Dev-only package**       | A package that may sit in the workspace's development installs but never in the production API image (ADR 0090).                                                                                |
| **Application role**       | The database role the API connects as (`app_api`, a member of `app_runtime`). It holds table grants and cannot change the schema (ADR 0092).                                                    |
| **Migration role**         | The database's owner, which `migrate` connects as. The only role that changes the schema (ADRs 0080, 0092).                                                                                     |
| **Data map**               | The entry every table has in its module's `tables.ts`: its area, kind, grants, each column's class and what account deletion does to its rows (ADR 0092).                                       |
| **Contract step**          | A migration statement that removes or narrows what older code may still read: a drop, a rename, a type change, a new `NOT NULL`. It waits until no running code reads the old shape (ADR 0093). |

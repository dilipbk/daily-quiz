# ENG-16 plan: contracts and fake data for the rest of Today

Ticket ENG-16, issue #208. Fullstack. Size **M** confirmed: one package (`packages/contracts`), new shapes and a new fake-server pattern, plus a one-line test count in `apps/api` and a one-line forward in `apps/mobile` (§5). No schema, no auth, no money. ADR 0131 reserved.

Read: roadmap ENG-16, BE-15 to BE-18, FE-11, FE-12a, FE-17a and §7 (PR #207); ADR 0128, 0122, 0062, 0117, 0124; spec §9.1, §12.9, §19.2, §19.3, §19.5, §19.6, D5-01, D5-02, DLY-06, CHL-01, CHL-03, CHL-05, PLAY-07, ONB-05, ONB-07, PRF-05; DS-04 boards 1, 2, 4, 5 and 6 (`docs/design/checks/ds-04/b01.mjs`, `b02.mjs`, `b04.mjs`, `b05.mjs`, `g-today.mjs`); DS-07's `ChallengeCard` (`checks/ds-07/g-compete.mjs`, boards 1 and 2); DS-05 boards 11 and 12 on the canvas.

## 1. What each screen needs, and what is missing

| Today module | What the boards show | Source today | Gap |
|---|---|---|---|
| Daily 5 card (FE-12a) | "Daily 5", a fan of its questions' domains, "5 questions picked for you", "about 1 minute"; offline with it prefetched (5.4) | `POST /sessions {source:'daily_5', date}` already returns a `daily_5` session with its `set`; each question has its `domain` | **No new schema.** The fake answers `daily_5` with the generic fixture (`fake/index.ts:117`), and a Daily 5 result carries `percentile: 71` though 17.14 shows no rank |
| "Your turn" (FE-17a) | One card per challenge waiting on the player: opponent "Sam" with initials, quiz domain, question count, "ends in 2 days"; in progress with Continue (§9.1 item 2); the count "1 challenge" in the closed row at the largest text; collapsed offline (5.4) | nothing | **Challenge shape and list endpoint** |
| Header avatar, username card (1.3), username screen and avatar builder (FE-11) | "You're QuietFalcon42. We picked this name for you."; Change name / Keep this name; board 11: check, available, taken with 3 suggestions, not allowed; board 12: five parts (skin tone, hair, hair colour, face, glasses) | `Player` has no username or avatar (`areas/identity.ts:42-48`) | **Profile shape, its update, a username check** |

The Daily 5 card has only its available drawing on Today (boards 1 to 5). A played Daily 5 on Today is not drawn: see §8, question 3.

## 2. Proposed shapes

All in `packages/contracts`, zod, each with fixtures in `src/fixtures/` and in the fixtures list so `fixtures.test.ts` parses them.

### 2.1 Daily 5 (`areas/sessions.ts`: no change)

The `daily_5` variant of `sessionSchema` already is the Daily 5 set: the five questions with their domains (the fan), the count (the meta) and the Standard limits (the minutes). Its `result` is the summary: a `CompletionResult` with `percentile: null`, since DLY-06's rank is the Global Daily's alone (board 17.14). Fixtures added:

- `daily5SessionFixture` is kept; `completedDaily5SessionFixture` with `daily5CompletionResultFixture` (4 of 5 correct, `percentile: null`, `creditedDate` its date, D5-02: XP and progress counted).

### 2.2 Challenges (new `areas/challenges.ts`)

```ts
/** CHL-01: what a link or a code names, and what a player types: six letters and digits. */
export const challengeCodeSchema = z.string().regex(/^[A-Z0-9]{6}$/);

const challengeBase = {
  code: challengeCodeSchema,
  /** Whether this player sent it: Rematch or Challenge back (CHL-05), and the two expired cards. */
  sentByMe: z.boolean(),
  /** The other player; `null` while no one has accepted (ADR 0117). Opponents show initials, never an avatar (DS-03 13.3). */
  opponent: z.object({ username: usernameSchema }).nullable(),
  quiz: quizSchema.pick({ id: true, title: true, domain: true, questionCount: true }),
  /** 72 h after it was sent (CHL-03); a challenge started before it resumes until then (PLAY-07). */
  expiresAt: isoTimestampSchema,
};
const challengeScoreSchema = z.object({ points: countSchema, correctCount: countSchema });

export const challengeSchema = z.discriminatedUnion('state', [
  z.object({ ...challengeBase, state: z.literal('your_turn') }),
  z.object({ ...challengeBase, state: z.literal('in_progress'), answeredCount: countSchema }),
  z.object({ ...challengeBase, state: z.literal('waiting'), mine: challengeScoreSchema }),
  z.object({ ...challengeBase, state: z.enum(['won', 'lost', 'draw']), mine: challengeScoreSchema, theirs: challengeScoreSchema }),
  z.object({ ...challengeBase, state: z.literal('expired') }),
]);

/** Which list: waiting on this player (Today's "Your turn", CHL-03), on someone else, or over. */
export const challengesQuerySchema = z.strictObject({
  status: z.enum(['to_play', 'waiting', 'finished']),
  ...pageQueryShape,
});
export const challengePageSchema = pageOf(challengeSchema);

export const listChallenges = defineEndpoint({
  id: 'challenges.list', area: 'challenges', method: 'GET', path: '/challenges',
  access: 'player', query: challengesQuerySchema, caching: 'none',
  success: { status: 200, body: challengePageSchema }, errors: [], ...
});
```

- The states are `ChallengeCard`'s (spec §12.9), as DS-07 draws them: `to_play` holds `your_turn` and `in_progress`; `waiting` holds `waiting` (opponent `null`: "Waiting for someone to accept"; named: "Waiting for Sam"); `finished` holds `won`, `lost`, `draw` and `expired`.
- One list per status, matching §19.3's `GET /challenges?status=`. Today asks for `to_play` only, so a player with many waiting challenges never pushes Today's cards off the first page. Cursor pagination per roadmap §7; ordered by `expiresAt`, soonest first.
- No time on the card: CHL-01's time is on the comparison, which is FE-17's (§8, question 1).

### 2.3 Username and avatar (`areas/identity.ts`)

They go on a profile resource, not on `Player`: `Player` is what the API already serves from `/me` (ADR 0106), and adding required fields there would mean implementing them in `apps/api` now, which is BE-17's. A new endpoint answers 404 in the API until BE-17 mounts it, as every unbuilt endpoint does.

```ts
/** ONB-07; the rule DS-05 11.1 proposes for BE-17 to confirm with the filter (ADR 0062). */
export const usernameSchema = z.string().regex(/^[A-Za-z0-9_]{3,20}$/);

/** PRF-05's basic avatar: one option for each part of DS-05 board 12. The option names are DS-12's. */
export const avatarSchema = z.strictObject({
  skinTone: slugSchema, hair: slugSchema, hairColour: slugSchema, face: slugSchema, glasses: slugSchema,
});

/** What other players may see of this player (spec §19.5 Profile). */
export const profileSchema = z.object({
  username: usernameSchema,
  /** `false` while the name is the generated one: Today's username card (DS-04 1.3) shows only then. */
  usernameChosen: z.boolean(),
  /** `null` until the player saves one; the app shows initials. */
  avatar: avatarSchema.nullable(),
});

export const updateProfileSchema = z
  .strictObject({ username: usernameSchema.optional(), avatar: avatarSchema.optional() })
  .refine((update) => update.username !== undefined || update.avatar !== undefined);

export const usernameQuerySchema = z.strictObject({ username: usernameSchema });
export const usernameCheckSchema = z.discriminatedUnion('result', [
  z.object({ result: z.literal('available') }),
  z.object({ result: z.literal('taken'), suggestions: z.array(usernameSchema).max(3) }),
  z.object({ result: z.literal('not_allowed') }),
]);
```

Endpoints: `GET /me/profile` (`profile.get`), `PATCH /me/profile` (`profile.update`, errors `username_taken` 409 and `username_not_allowed` 422: the name can be taken between the check and the save) and `GET /usernames/check?username=` (`usernames.check`). All `player`, `caching: 'none'`.

- "Keep this name" sends `PATCH /me/profile` with the current name, which sets `usernameChosen`, so the card stays dismissed on every device.
- Saving the same name a player already has is allowed and is not a conflict.
- A name held for moderation review (ADR 0062) shows to its owner as saved. The boards draw no review state, so the shape has none.

### 2.4 Error codes (`errors.ts`)

`username_taken` (409) and `username_not_allowed` (422), each with a problem fixture (the existing test requires one per code).

## 3. The fake server

- **`createSession` by `source`:** `global_daily` as now; `daily_5` returns `daily5SessionFixture` with the date sent and id `session-daily5-<date>`; `quiz` returns `quizSessionFixture` with the `quizId` and `mode` sent.
- **`completeSession` by the session it completes:** the fake remembers the source of each session it started. A Daily 5 or a quiz is answered with `percentile: null`; a Global Daily keeps 71. This needs the path params (§5).
- **Profiles:** each new guest gets `newPlayerProfileFixture` (generated `QuietFalcon42`, not chosen, no avatar). `PATCH /me/profile` updates and remembers it, as `updateMe` does for the goal; a taken or blocked name is refused with its code.
- **Username check:** answered from the name sent, as boards 11.3 to 11.5 show: `Sam` is taken with `SamRivera_7`, `SamQuizzes`, `Sam_R`; `Sam_xx` is not allowed; anything else is available. The fixtures hold both lists.
- **Challenges:** empty lists in every scenario but `challenges`.

New scenarios, added to `scenarios` so the app's dev menu lists them:

| Scenario | What changes | Boards it reaches |
|---|---|---|
| `challenges` | One challenge in each state: `to_play` = Sam's `your_turn` (History, 5 questions, ends in 2 days) and Amira's `in_progress` (3 of 8); `waiting` = no one accepted, and waiting for Kenji; `finished` = won, lost, draw, expired (theirs), expired (mine, no one accepted). Covers spec §19.6's "expired challenge" | DS-04 1.1, 1.4, 2.2, 4.1; DS-07 1.1, 2.1 |
| `daily5Played` | `daily_5` returns the completed session with its result | Today after the Daily 5, from a second device (see §8, question 3) |
| (existing) `hundredDayStreak` | Its player has a chosen name and an avatar | the header avatar, Profile |
| (existing) `offline`, `slowNetwork`, `serverErrors` | Unchanged; they already cover Daily 5 offline (5.4), slow and failed for every new endpoint | DS-04 5.1 to 5.5 |

## 4. Order of work (test-first, `mattpocock-skills:tdd`)

1. Errors: the two codes and their problems (`errors.test.ts`).
2. Identity: `usernameSchema`, `avatarSchema`, `profileSchema`, `updateProfileSchema`, the check; tests for the edges (2 and 21 characters, a space, an empty update, a sixth avatar part refused).
3. Challenges: the schema and query; tests that each state parses with its own fields and refuses another's (a `won` without `theirs`, a `waiting` with `answeredCount`).
4. Registry and OpenAPI: add the four endpoints and `Challenge`, `Profile` and `Avatar` to `sharedSchemas`; `endpoints.test.ts`, `openapi.test.ts` and `tests/node/openapi-validity.test.ts` cover them as they cover every endpoint.
5. Fixtures for each endpoint part and each challenge state.
6. Fake server: `fake.test.ts` cases for each `source`, the percentile by source, the profile round trip and refusals, the check's three answers and each scenario.
7. `apps/api/tests/registry.test.ts`: the count of personal endpoints goes from 6 to 10 (it is a guard on that count, not on behaviour); `access.test.ts` walks the list and needs nothing.
8. `apps/mobile/src/mocks/fake-transport.ts`: forward `params` and `query` to the fake (one line, §5).
9. ADR 0131; `pnpm verify`; `mattpocock-skills:code-review`.

## 5. Two edits outside `packages/contracts`

- `apps/api/tests/registry.test.ts:54` and `:68`: `expect(personal).toHaveLength(6)` becomes 10; `apps/api/tests/openapi.test.ts:73`: the registry count goes from 15 to 19. Nothing else in the API changes; the new endpoints answer 404 until BE-15 and BE-17 mount them.
- `apps/mobile/src/mocks/fake-transport.ts`: the fake transport drops `params` and `query` today. The challenge list needs its `status`, and the percentile needs the `sessionId`. `FakeRequest` gains both, optional, and the transport passes them through. FE-03 and FE-07 don't touch this file as far as I can see; the PM should confirm.

## 6. How each done-when line is proven

| Done-when | Evidence |
|---|---|
| Each new shape has a schema, a fixture and a scenario | `fixtures.test.ts` parses every fixture with its endpoint's schema; `fake.test.ts` names the scenario per shape |
| The fake answers `daily_5` and challenge requests from them | `fake.test.ts`: `createSession` per source; `challenges.list` per status in `challenges` and empty elsewhere |
| The contract tests pass | `pnpm verify` green, including the API's registry and OpenAPI tests |

Requirements: D5-01 and D5-02 (the Daily 5 session and result fixtures), CHL-01 (opponent, quiz, scores, the code), CHL-03 (the `to_play` list, `expiresAt`), CHL-05 (`sentByMe`), PLAY-07 (`in_progress` until `expiresAt`), PRF-05 and ONB-07 (profile, check), §9.1 (the scenarios reach every Today board listed).

Edge cases for a contract ticket: empty (empty lists, `avatar: null`), error and offline (existing scenarios answer every new endpoint), duplicate and retry (`PATCH /me/profile` with the same name succeeds; the list is a read), time zones (`expiresAt` is UTC; the app formats "ends in"), screen reader and largest text (the shapes carry the counts the labels need: `questionCount`, `answeredCount`, the list's length).

## 7. ADR 0131 (reserved)

"Today's last contracts: a profile beside the player, one challenge list per status, and a fake that answers by source." It records why username and avatar are not on `Player`, why the list is split by status, and that the fake now remembers which source each session it started had.

## 8. Questions for the PM

1. **Scope of challenges.** This plan gives only the list, which is all of Today. The roadmap has FE-17 depend on ENG-16 too, and FE-17 also needs create, fetch by code, accept, the comparison (CHL-01's per-question results and time) and blocks. Keep those out and propose them as a separate ENG ticket (recommended: they are BE-15's whole surface and would double this ticket), or add them here?
2. **The username check and `PATCH /me/profile`.** Today needs only the profile; the check and the update are FE-11's screens (boards 11 and 12). The plan includes them so FE-11 is not blocked again. Cut them if you want ENG-16 to stay strictly Today.
3. **A played Daily 5 on Today is not drawn.** DS-04 shows the Daily 5 card only as available. The `daily5Played` scenario gives FE-12a the data; what the card shows is a design question for the UI designer, not this ticket. Raise it with DS-04's owner?
4. **The `apps/mobile` one-liner** (§5): confirm FE-03 and FE-07 don't touch `src/mocks/fake-transport.ts`, or I leave it to FE-12a and FE-17a.

## 9. Proposed tickets

- The rest of the challenge contract for FE-17 (question 1), if kept out.
- BE-17 to keep the username out of request logs: the check carries it in the query string.

## 10. Rulings (owner, 2026-12-20: "go as you recommend")

1. Challenges: only the list. The rest of the challenge contract is proposed as its own ticket.
2. The username check and `PATCH /me/profile` stay in.
3. A played Daily 5 on Today goes to the UI designer through the PM.
4. The `apps/mobile` one-liner is in. Neither FE-03's nor FE-07's branch, committed or not, touches `src/mocks/fake-transport.ts`.

Built as planned, with two changes. `engineering:system-design` found that the server cannot know an `in_progress` challenge's answered count, because a challenge is graded in one batch at the end (Tier B). The field is dropped, and the app takes the count from its saved session. The second change: the fake now checks `params` and `query` against the contract as it already checked the body, so a caller that leaves out a required query is refused as the API would refuse it. The existing progress tests now send their query.

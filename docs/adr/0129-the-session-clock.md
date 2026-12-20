# 0129. The session machine owns the clock, and the UI thread draws it

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |
| **Ticket** | `FE-03` |
| **Requirements** | `PLAY-03`, `A11Y-04`, `A11Y-08`, §10.2, §10.3, §10.6 |

## Context

FE-03 grows FE-02b's session machine to all of §10.2 and adds the clock of §10.3. Roadmap §7 and the ticket's done-when ask for no React render per timer tick. ADR 0035 draws the ring with SVG, and ADR 0037 asks for our own versioned persistence of the machine.

Four choices are not settled by those ADRs:

- where the deadline lives;
- how the seconds change without a render;
- whether `loading` and `error` belong in the machine;
- what the saved progress of an unfinished session holds, and how a pause works.

## Decision

1. **The machine owns each deadline.** It keeps how long the open question's clock has run, by the monotonic clock, so a change of the device's time or zone moves nothing. While the clock runs, it holds one delayed transition for each moment: the warning, the three ticks and the timeout.
   - The warning and the ticks have no target. They play the haptic and sound and say the warning, and change no state.
   - The screen reads narrow slices of the machine, so a tick renders nothing.
   - Untimed (A11Y-08) fires none of these moments. Each answer still carries the time it was open, and is scored against the Standard limit (D13).
2. **The UI thread draws it.** The screen subscribes to the machine outside React. When the clock starts or restarts, the screen runs a Reanimated shared value from the time left to 0 with a linear `withTiming`, and holds it when the clock stops. TimerRing and TimerBar derive the arc, the bar and the warning look from that value. While the clock runs, the ring's seconds are the `text` prop of a read-only `TextInput`, set by `useAnimatedProps`. A render (iOS) or a layout pass (Android) puts the field back to its value at mount. Reanimated skips a `text` equal to the last one it wrote, so the field then stays wrong until the next second. The animated field therefore shows only while nothing renders the ring. While the clock stands still, the ring shows the machine's time left in a plain field; that value changes only as the clock stops or starts. Only a running screen reader makes a render, once a second, for the accessible value (§10.3), so while one runs the ring shows that same value in the plain field.
3. **`loading` and `error` stay with the query FE-02b built.** The machine starts once the question set is on the phone, at `intro`, or at `presenting` for Untimed. §10.2's table lists them as machine states. Fetching and retrying are already React Query's, and DS-04 boards 7.1 to 7.4 are met by `LoadState`.
4. **A question with pictures waits for them.** The clock holds for up to 5 s while the question's pictures load, in its paused look, and the wait is pause time (DS-04 ruling 7). The screen prefetches the open question's pictures and the next one's with `expo-image` (§10.7). It tells the machine when they have loaded or failed, since a longer wait would not bring a failed picture. A picture still missing at 5 s shows its alt text (FE-04a).
5. **Saved progress is our own record, version 1** (FE-03's second pull request). It is not XState's persisted snapshot, and not the server's session snapshot (GLOSSARY).
   - It holds when the session started, the timer setting it started with, the open question, whether it is answered, each answer with its times, how long the open question's clock has run, its pause time and the time of the save. The grades are not saved: a restore grades the answers again, so a change of the grade's shape cannot break a saved record. The start time is kept so a continued session's completion says when it began, and the timer setting so a changed setting never changes a session already under way.
   - It is saved in the MMKV store `sessions`, keyed by session id, as a question shows, as it is answered and as the session pauses. A finish deletes it, and so does Leave quiz once the daily's date is over. A record that does not parse is dropped.
   - A restored session always opens paused, since delayed events cannot outlive the app. The time from the save to the restore is pause time, or none if the device's clock went back.
6. **One `paused` state for every pause** (§10.2). `BACKGROUND` (any app state other than `active`) and `QUIT_REQUESTED` pause from the intro, a question, the reveal and the explanation, and `RESUME` returns:
   - to the 3-2-1 from 3, for a pause during it;
   - to the same question with its time left, re-armed for 250 ms against a double tap;
   - to the explanation, for a pause during the lock, the reveal or the explanation. An answer is in, so nothing is lost.
   The screen sends `RESUME` only when the pause cover's fade has ended (DS-04 decision 13). `LEAVE`, confirmed in the platform's alert, ends the session in `abandoned`.
7. **A daily replayed for practice saves and sends nothing** (ADR 0125). Its screen gives the machine no `save` and keeps its result in memory, so the replay never reaches saved progress, the finished dailies or the outbox. Its Leave quiz is destructive and says the answers won't be saved.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A `setInterval` in the screen, with the seconds in React state | A render every second, and the deadline in a component instead of the machine (§10.2) |
| The warning and ticks as machine states | Each would be a new snapshot and a render of whatever reads the state |
| The seconds as React text, rendered by `useAnimatedReaction` once a second | It meets "no render per frame" but not roadmap §7's "no render per tick", which allows one only for the screen reader |
| `loading` and `error` inside the machine | The machine would take on fetching, retry and cache rules that React Query already gives, for no change on screen |
| XState's `getPersistedSnapshot` | It ties the saved format to XState's internals and to delayed events that a kill cancels; ADR 0037 asks for our own adapter |
| Waiting on each picture's own load event | It means wiring every picture in the question and the answers to the screen. The prefetch already warms the cache, which the next question needs too (§10.7) |

## Consequences

- A screen that shows the session must read the machine with `useSelector`, never `useMachine`, or a tick re-renders it.
- The read-only `TextInput` was checked on an iOS 26 simulator and an Android emulator on 2026-12-20. If a later React Native stops honouring its `text` prop, the fallback is the `useAnimatedReaction` render once a second, and this ADR is amended.
- The picture wait trusts `expo-image`'s prefetch. A prefetch that hangs costs the full 5 s, which is the most the ruling allows.
- The answers can be tapped during the picture wait, and the wait is pause time, so an answer given in it has an elapsed time of 0 and earns the full speed bonus. This is accepted: the wait is at most 5 s, and the pause is logged for the server's plausibility checks.
- Audio is not prefetched yet: `expo-image` fetches only pictures. `audio_prompt` questions arrive in V1, and their prefetch comes with them.
- Saved progress is written at the state changes, not while the clock runs. The app saves on its way to the background, which is how a kill comes on both platforms; a crash in the middle of a question restores it with the time it had at its last save, and the rest counts as pause time.
- FE-07's outbox write belongs in the same `onFinish` as the saved progress's deletion, and only outside practice.
- Revisit when Tier A sessions arrive (V2): there the server owns the clock and `reconnecting` joins the machine.

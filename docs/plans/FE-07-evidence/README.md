# FE-07 evidence: one completion, synced once after a kill mid-send

Done-when: "A daily played in airplane mode syncs exactly once on reconnect, in an emulator test that kills the app mid-send."

## Android emulator (API 36): done

Steps 1, 2 and 5's Today screen (`01`, `02`, `05`) come from the first run, a development build of `25f5e8e` on FE04b_Phone. Steps 3 to 5's developer screen and `adb-transcript.txt` (`03`, `04`) were run again on `a5cb94d`, the branch after the review fixes, on FE07_Phone. Metro was on port 8092. The data source was the fake server's **Slow network** scenario, which credits a completion at once and waits 7 s to answer, so a kill fits inside that window. The `globalDaily` flag was on. The app was driven with `adb`. `adb-transcript.txt` holds the reconnect, the kill and the relaunch with their logcat lines.

1. Online, after a return to the app, the developer screen showed today and tomorrow kept (`01-kept-today-and-tomorrow.jpg`).
2. `cmd connectivity airplane-mode enable`. Today opened the kept daily, and all eight questions were played offline (`02-result-offline.jpg`). The result read 6 of 8 with "Streak, 1 day" before any send. The picture question showed its "Picture not loaded" state, because pictures are not kept (ADR 0130).
3. The developer screen read `session-2026-12-20: waiting · arrivals 0` (`03-waiting-offline.jpg`). In the second run FE-03's timer ran out on each question, so the result read 0 of 8; the score plays no part in the send.
4. `cmd connectivity airplane-mode disable`. The fake logged the first arrival 2 s later (4 s in the second run), and `am force-stop` ran 0.3 s after that, before the 7 s answer.
5. On relaunch the outbox sent again under the same key. The developer screen read `synced · arrivals 2, keys 1, bodies 1, launches 2` (`04-synced-after-relaunch.jpg`). The fake credited once: the second arrival got the stored result, and Today showed the server's streak of 1 (`05-today-after-sync.jpg`).

In the second run both arrivals carry key `1b194f75-…` and body hash `74d36d38`, from launches `sufxcdv8` and `5mzhoe8x`. In the first run they carried key `468a4842-…` and body hash `b8874fc3`.

The same path runs in Jest: `send.test.ts` "syncs exactly once when the app is killed mid-send (OFF-03)".

## Themes and text size

- Android, dark, font scale 2.0, Today after the sync: `06-android-dark-largest-today.jpg`. The streak badge sits under the development build's tools button, which only development builds draw.
- iOS simulator (iPhone 17 Pro, iOS 26.5), light, Today from this branch's bundle: `07-ios-light-today.jpg`.
- iOS simulator, dark, the largest accessibility text size, Today after the rebase on FE-03: `08-ios-dark-largest-today.jpg`.
- Android light at the default size: `01` to `05`.

FE-07 adds no new user-facing view: the streak header and Today keep their layout and now read the outbox. The iOS run did not repeat the airplane-mode test. The outbox is the same JavaScript on both platforms, over MMKV.

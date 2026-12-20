# FE-07 evidence: one completion, synced once after a kill mid-send

Done-when: "A daily played in airplane mode syncs exactly once on reconnect, in an emulator test that kills the app mid-send."

## Android emulator (FE04b_Phone, API 36): done

Development build of `feat/FE-07-outbox-and-prefetch` at `25f5e8e` (before the rebase on FE-03 and the review fixes), Metro on port 8092. The data source was the fake server's **Slow network** scenario, which credits a completion at once and waits 7 s to answer, so a kill fits inside that window. The `globalDaily` flag was on. The app was driven with `adb`. `adb-transcript.txt` holds the reconnect, the kill and the relaunch with their logcat lines.

1. Online, after a return to the app, the developer screen showed today and tomorrow kept (`01-kept-today-and-tomorrow.jpg`).
2. `cmd connectivity airplane-mode enable`. Today opened the kept daily, and all eight questions were played offline (`02-result-offline.jpg`). The result read 6 of 8 with "Streak, 1 day" before any send. The picture question showed its "Picture not loaded" state, because pictures are not kept (ADR 0130).
3. The developer screen read `session-2026-12-20: waiting · arrivals 0` (`03-waiting-offline.jpg`).
4. `cmd connectivity airplane-mode disable`. The fake logged the first arrival 2 s later, and `am force-stop` ran 0.3 s after that, before the 7 s answer.
5. On relaunch the outbox sent again under the same key. The developer screen read `synced · arrivals 2, keys 1, bodies 1, launches 2` (`04-synced-after-relaunch.jpg`). The fake credited once: the second arrival got the stored result, and Today showed the server's streak of 1 (`05-today-after-sync.jpg`).

Both arrivals carry key `468a4842-…` and body hash `b8874fc3`, from launches `46goa80q` and `hhrlorr8`.

The same path runs in Jest: `send.test.ts` "syncs exactly once when the app is killed mid-send (the done-when, FE-07)".

## Themes and text size

- Android, dark, font scale 2.0, Today after the sync: `06-android-dark-largest-today.jpg`. The streak badge sits under the development build's tools button, which only development builds draw.
- iOS simulator (iPhone 17 Pro, iOS 26.5), light, Today from this branch's bundle: `07-ios-light-today.jpg`.
- iOS simulator, dark, the largest accessibility text size, Today after the rebase on FE-03: `08-ios-dark-largest-today.jpg`.
- Android light at the default size: `01` to `05`.

FE-07 adds no new user-facing view: the streak header and Today keep their layout and now read the outbox. The iOS run did not repeat the airplane-mode test. The outbox is the same JavaScript on both platforms, over MMKV.

# FE-05b: the owner's device pass

Not run yet. Use a development build against an API the phone can reach. Profile, Developer shows the player and the data source.

1. **First launch on Hermes, both phones.** Install, open, read the player under Identity. Kill the app and open it: the same player.
2. **First launch offline.** Delete the app's data (Android), or tap "Forget the device credential" and kill the app (iPhone). Turn on airplane mode and open the app: it opens, and the strip says "Offline". Turn airplane mode off: a player appears within a few seconds, without a restart.
3. **A 307 redirect.** Point the app at a server that answers `POST /auth/guest` with a 307 to another host. The other host must receive nothing, and the app shows "No player yet". Repeat on both phones: each platform has its own `fetch`.
4. **iPhone to iPhone.** Note the player on the old iPhone.
   - Apple's direct transfer (hold the phones together): the new iPhone shows the same player.
   - An encrypted backup on a computer, restored to the new iPhone: the same player.
   - An iCloud backup, restored to the new iPhone: expected to be a new player (ADR 0122). Note what happens.
   - Open the app on both phones: both keep working as that player.
5. **Android to Android.** After a transfer the new phone shows a new player.
6. **VoiceOver and TalkBack.** Go offline on Today: "Offline. Your answers are saved on this device." is spoken once. Change tab: it is not spoken again. The strip is one stop, and the content under it still responds.
7. **The strip is drawn each time.** Go offline and online ten times, and change the theme between some of them. On the Android emulator the strip sometimes kept its space and was not drawn (`android-strip-not-drawn.jpg`, left).

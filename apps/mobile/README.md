# @repo/mobile

The Expo app: iOS, Android and web. FE-01 built the shell: four tabs, themes from tokens, i18n, flags, error boundaries and a developer menu. The screens are placeholders until their tickets.

## Run it locally

No account, key or secret is needed. Run everything through pnpm so the workspace's Node version is used.

```bash
pnpm install                                  # from the repository root
cd apps/mobile

pnpm exec expo prebuild --clean               # generates ios/ and android/ (git-ignored, ADR 0007)
pnpm exec expo run:ios                        # boot a simulator first; don't pass --device
JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home \
  pnpm exec expo run:android --variant debug  # start an emulator first
pnpm run web:export && pnpm exec expo serve   # web: export, then serve dist/

# Release builds, which need no dev server:
pnpm exec expo run:ios --configuration Release
JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home \
  pnpm exec sh -c 'cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a'
```

You need Xcode 26.4 or later with CocoaPods, and JDK 17 with the Android SDK (Gradle fetches the platform and build-tools it needs).

Known rough edges on Expo CLI 58.1.20:

- `expo run:android` builds and installs, then fails its own launch step. Start the dev server with `pnpm start`, then open the app by hand:
  `adb reverse tcp:8081 tcp:8081 && adb shell am start -a android.intent.action.VIEW -d "dailyquiz://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"`.
- After changing `app.config.ts` or any dependency, run `expo prebuild --clean` again: Gradle doesn't notice a changed dependency and reuses the old JavaScript bundle.

## Checks

```bash
pnpm test                                     # Jest (jest-expo); also part of `pnpm verify` at the root
pnpm typecheck
scripts/check-page-size.sh android/app/build/outputs/apk/release/app-release.apk   # Android 16 KB page size
```

## The gallery (FE-02)

Every design-system component in every drawn state, in development builds only: open the developer menu and tap Gallery, or open `dailyquiz://dev/gallery/<component>?theme=light|dark|hcLight|hcDark`. Add a state as one line in `src/features/gallery/entries/`. Text sizes come from the system setting.

```bash
scripts/capture-gallery.sh android emulator-5554 /tmp/gallery   # or: ios <simulator-id> <dir>
```

The script photographs each page in four themes at the default and the largest text size, with a development build already connected to Metro. When an entry gains a state, update its count in the script; `gallery.test.tsx` fails until you do.

A production export must not hold the gallery or the fake server: `expo export --platform android --output-dir <dir>`, then `find <dir> -name '*.hbc' -exec strings {} + | grep -E 'octoday-gallery-workbench|octoday-fake-server'` finds nothing. CI makes the same search of the web export.

## Not wired yet

Everything that needs an account waits for the EAS half of FND-05: `eas.json`, the EAS project id, EAS Update, `expo-observe` (ADR 0009), the Sign in with Apple entitlement (ADR 0010), Sentry and PostHog keys, Google client ids, push credentials and the real bundle identifier. The identity in `app.config.ts` is a placeholder and must never be uploaded.

## The shell (FE-01)

- **Environment.** Copy `.env.example` to `.env.local`. `src/lib/env.ts` parses the `EXPO_PUBLIC_*` variables at start-up and throws naming a bad one.
- **Themes.** `@repo/design-tokens` builds `light`, `dark`, `hcLight` and `hcDark` from `docs/design/tokens.json`. The app picks one from the stored preference, the system scheme and the system contrast setting (`src/design-system/theme`).
- **Fonts.** `assets/fonts` holds Figtree 600, 700 and 800 (github.com/erikdkennedy/figtree, commit 032dfa7) and Inter 400, 500 and 700 (rsms/inter release v4.1, `extras/ttf`), each with its upstream OFL 1.1 text beside it. DS-12 confirms the licences for the store build.
- **Tab icons.** iPhone uses SF Symbols. Android uses the PNGs in `assets/tab-icons`, rendered at 96 px from the Material Symbols font (weight 400), because high-contrast text outlines a font's glyphs. DS-12 confirms their Apache 2.0 licence for the store build.
- **Strings.** Every string is an ICU message in `src/lib/i18n/locales/en.json`. The pseudo-locale is `en-XA`: set an Android device to it, pick it in the developer menu, or set `EXPO_PUBLIC_LOCALE=en-XA`.
- **Flags.** `useFlag(name)` reads the flags of `GET /config` (ADR 0047), kept on the device. A new flag gets a default in `src/lib/flags/flags.ts`.
- **Errors.** Every route file exports `ErrorBoundary` from `src/lib/errors`; a test in `packages/config/tests` fails when one doesn't.
- **Play a quiz.** The Global Daily is behind the `globalDaily` flag, off by default. In the developer menu turn the flag on and pick New player as the data source; Today then shows Play.
- **Developer menu.** Profile, then Developer, or `dailyquiz://dev`; not in production. Theme, language, flag overrides, the data source and the identity (development builds), a test error, and the Hermes checks.
- **Data source.** The developer menu answers from the real API or from a scenario of the fake server (ADR 0042). In a scenario the app never touches SecureStore.
- **Server data.** Queries are kept for 7 days and restored before the first render (ADR 0122). Mark one that must not be written with `meta: { persist: false }`.

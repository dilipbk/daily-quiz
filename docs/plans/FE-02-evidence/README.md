# FE-02 evidence

Contact sheets from `apps/mobile/scripts/capture-gallery.sh`: one per component and platform. Each row is a text size and a theme (default then largest; dark, hcDark, hcLight, light), and the shots in a row run left to right through the component's states.

- `android-*.jpg`: Medium Phone, API 36, development build, 100% and 200% font scale. FE-02a, 2026-12-15.
- The button, skeleton and toast sheets were retaken on 2026-12-15 after the review of PR #176, with every panel whole except one: on iPhone, the skeleton's hand-over to ErrorState runs past the first screen, and `ios-error-state.jpg` shows it.
- The system-contrast sheets predate one fix: the tertiary button's veil and focus ring are rounded now, as the button sheets show.
- TalkBack, same emulator: when ErrorState replaces the skeleton, focus lands on the title and one utterance follows, "We couldn’t load today’s quiz. Check your connection and try again., Heading" (TalkBack's "Display speech output").
- `ios-*.jpg`: iPhone 17 Pro simulator, iOS 26.5, development build, default and AX5. FE-02a, 2026-12-15.
- `*-system-contrast.jpg`: the light theme with Android's high-contrast text and iOS Increase Contrast on.
- `android-greyscale.jpg`: the light theme without colour.
- The iPhone's accessibility tree is not captured: it needs VoiceOver or Accessibility Inspector.

## Text at the iPhone's largest size (AX5)

iPhone 17 Pro simulator, iOS 26.5, 2026-12-15, from `onTextLayout`. "Design" is DS-03 §3's "iOS AX5" column.

| Token | Default | Design at AX5 | Measured at AX5 | Difference |
|---|---|---|---|---|
| `display` | 34 | 60 | 58.0 | -3% |
| `title1` | 28 | 58 | 56.0 | -3% |
| `title2` | 22 | 56 | 52.0 | -7% |
| `title3` | 20 | 55 | 52.0 | -5% |
| `headline` | 17 | 53 | 48.0 | -9% |
| `body` | 17 | 53 | 48.0 | -9% |
| `callout` | 16 | 51 | 45.7 | -10% |
| `footnote` | 13 | 44 | 37.7 | -14% |
| `caption` | 12 | 43 | 38.3 | -11% |
| `code` | 15 | 49 | 43.7 | -11% |
| `countdown` | 88 | fixed | 88 | none |

React Native's `dynamicTypeRamp` scales through `UIFontMetrics`, which follows the growth of Apple's line heights (body 22 to 62); DS-03's column is Apple's table of point sizes. The PM accepted the measured sizes on 2026-12-15: the boards draw the larger text, so a layout that fits them fits the app.

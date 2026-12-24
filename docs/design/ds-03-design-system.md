# DS-03: the design system

Ticket DS-03, issue #49. UI designer, 2026-12-11. Direction A, "Cut paper", from DS-01.

This is the record of the design system: the tokens, the rules that go with them, every measurement, and what is still open. The artboards are on the design canvas, page **Design system** (https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6). The independent critique is in [ds-03-critique.md](ds-03-critique.md).

| File | What it is |
|---|---|
| `tokens.json` | Every token: primitive ramps, semantic tokens for four themes, component tokens, the contrast pairs, type, space, radius, elevation, sizes, motion, haptics, sound. DS-11 builds `packages/design-tokens` from it. |
| `checks/build-tokens.mjs`, `checks/ramps.mjs` | Write `tokens.json`. Change a colour here, never in the JSON. |
| `checks/contrast.mjs`, `contrast.txt` | Contrast of every text and control pair in every theme. |
| `checks/colour-vision.mjs`, `colour-vision.txt` | Category fills against Correct and Wrong, and against each other, with normal vision and three simulations. |
| `checks/coverage.mjs`, `coverage.txt` | What each font file holds. |

Run the checks from the repo root. Each exits non-zero on a failure.

```
node docs/design/checks/build-tokens.mjs
node docs/design/checks/contrast.mjs
node docs/design/checks/colour-vision.mjs
node docs/design/checks/coverage.mjs <folder of .ttf files>
```

## 1. The artboards

| Artboard | File on the canvas | Size | Covers |
|---|---|---|---|
| 1 Colour, light | `ds-01-colour-light.dc.html` | 1240 × 5071 | §12.2, A11Y-06 |
| 2 Colour, dark | `ds-02-colour-dark.dc.html` | 1240 × 3507 | §12.2, A11Y-06 |
| 3 Colour, high contrast | `ds-03-colour-high-contrast.dc.html` | 2360 × 3523 | §12.2, A11Y-06, A11Y-12 |
| 4 Colour vision | `ds-04-colour-vision.dc.html` | 2212 × 6231 | §12.2, A11Y-05; DS-01 finding 1 |
| 5 Light hues on a pale ground | `ds-05-papers-on-ground.dc.html` | 1440 × 2526 | §12.2, A11Y-06; DS-01 finding 5 |
| 6 Type | `ds-06-type.dc.html` | 1760 × 5374 | §12.3, A11Y-03, A11Y-12; DS-01 finding 4 |
| 7 Space, shape, elevation, motion, haptics and sound | `ds-07-space-motion.dc.html` | 1760 × 3786 | §12.4 to §12.8, A11Y-04, A11Y-07, A11Y-13 |
| 8.1 AnswerButton: text | `ds-08-answer-question-1.dc.html` | 2456 × 4456 | §12.9, §9.2, §11.3, QT-04, A11Y-01, A11Y-02, A11Y-05, A11Y-07, A11Y-10, A11Y-11, A11Y-12 |
| 8.2 AnswerButton: image | `ds-08-answer-question-2.dc.html` | 2456 × 8713 | §12.9, §9.2, §11.3, QT-04, A11Y-01, A11Y-02, A11Y-05, A11Y-07, A11Y-10, A11Y-11, A11Y-12 |
| 8.3 QuestionView | `ds-08-answer-question-3.dc.html` | 2456 × 8773 | §12.9, §9.2, §11.3, QT-04, A11Y-01, A11Y-02, A11Y-05, A11Y-07, A11Y-10, A11Y-11, A11Y-12 |
| 8.4 Accessibility settings and sizes (A11Y-12) | `ds-08-answer-question-4.dc.html` | 2456 × 3649 | §12.9, §9.2, §11.3, QT-04, A11Y-01, A11Y-02, A11Y-05, A11Y-07, A11Y-10, A11Y-11, A11Y-12 |
| 8.5 QuestionView: content blocks | `ds-08-answer-question-5.dc.html` | 2456 × 15680 | §12.9, §9.2, §11.3, QT-04, A11Y-01, A11Y-02, A11Y-05, A11Y-07, A11Y-10, A11Y-11, A11Y-12 |
| 9.1 TimerRing | `ds-09-timer-progress-1.dc.html` | 2456 × 2141 | §12.9, §9.2, §10.3, D13, A11Y-01, A11Y-04, A11Y-05, A11Y-07, A11Y-08 |
| 9.2 TimerBar | `ds-09-timer-progress-2.dc.html` | 2456 × 2294 | §12.9, §9.2, §10.3, D13, A11Y-01, A11Y-04, A11Y-05, A11Y-07, A11Y-08 |
| 9.3 ProgressSegments | `ds-09-timer-progress-3.dc.html` | 2456 × 2794 | §12.9, §9.2, §10.3, D13, A11Y-01, A11Y-04, A11Y-05, A11Y-07, A11Y-08 |
| 9.4 In context: the session header | `ds-09-timer-progress-4.dc.html` | 2456 × 3642 | §12.9, §9.2, §10.3, D13, A11Y-01, A11Y-04, A11Y-05, A11Y-07, A11Y-08 |
| 10.1 DailyCard on a deep paper (Science) | `ds-10-cards-1.dc.html` | 2456 × 13568 | §12.9, §9.1, DLY-03, DLY-04, DLY-06, RES-05, OFF-03, CHL-01, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.2 DailyCard on a bright paper (Sports) | `ds-10-cards-2.dc.html` | 2456 × 12233 | §12.9, §9.1, DLY-03, DLY-04, DLY-06, RES-05, OFF-03, CHL-01, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.3 QuizCard S: list row | `ds-10-cards-3.dc.html` | 2456 × 4571 | §12.9, §9.1, DLY-03, DLY-04, DLY-06, RES-05, OFF-03, CHL-01, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.4 QuizCard M: grid tile | `ds-10-cards-4.dc.html` | 2456 × 4744 | §12.9, §9.1, DLY-03, DLY-04, DLY-06, RES-05, OFF-03, CHL-01, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.5 QuizCard L: feature card | `ds-10-cards-5.dc.html` | 2456 × 7595 | §12.9, §9.1, DLY-03, DLY-04, DLY-06, RES-05, OFF-03, CHL-01, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.6 ChallengeCard | `ds-10-cards-6.dc.html` | 2456 × 13483 | §12.9, §9.1, DLY-03, DLY-04, DLY-06, RES-05, OFF-03, CHL-01, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.7 Shared parts: StatusTag and ProgressBar | `ds-10-cards-7.dc.html` | 2456 × 3028 | §12.9, §9.1, DLY-03, DLY-04, DLY-06, RES-05, OFF-03, CHL-01, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 11.1 CategoryChip: states | `ds-11-category-1.dc.html` | 2456 × 2660 | §12.2, §12.9, ONB-01, EXP-01, EXP-04, A11Y-01, A11Y-05, A11Y-07 |
| 11.2 CategoryChip: interests picker and filter row | `ds-11-category-2.dc.html` | 2456 × 9073 | §12.2, §12.9, ONB-01, EXP-01, EXP-04, A11Y-01, A11Y-05, A11Y-07 |
| 11.3 CategoryCard: states | `ds-11-category-3.dc.html` | 2456 × 5757 | §12.2, §12.9, ONB-01, EXP-01, EXP-04, A11Y-01, A11Y-05, A11Y-07 |
| 11.4 CategoryCard: all eleven (Explore, EXP-01) | `ds-11-category-4.dc.html` | 2456 × 5109 | §12.2, §12.9, ONB-01, EXP-01, EXP-04, A11Y-01, A11Y-05, A11Y-07 |
| 12.1 StreakFlame | `ds-12-progress-rewards-1.dc.html` | 2456 × 5347 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 12.2 XPBar | `ds-12-progress-rewards-2.dc.html` | 2456 × 3824 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 12.3 LevelBadge | `ds-12-progress-rewards-3.dc.html` | 2456 × 1258 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 12.4 DailyGoalRing | `ds-12-progress-rewards-4.dc.html` | 2456 × 4634 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 12.5 BadgeTile | `ds-12-progress-rewards-5.dc.html` | 2456 × 4419 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 13.1 Button: variants and states | `ds-13-basics-1.dc.html` | 2456 × 5160 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.2 Button: sizes, icons and long labels | `ds-13-basics-2.dc.html` | 2456 × 4242 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.3 Avatar | `ds-13-basics-3.dc.html` | 2456 × 2037 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.4 Toast | `ds-13-basics-4.dc.html` | 2456 × 6007 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.5 OfflineBanner | `ds-13-basics-5.dc.html` | 2456 × 6740 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.6 Pending sync and the held rank (RES-05, DLY-06) | `ds-13-basics-6.dc.html` | 2456 × 7199 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.7 Skeleton | `ds-13-basics-7.dc.html` | 2456 × 5393 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.8 EmptyState | `ds-13-basics-8.dc.html` | 2456 × 4220 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.9 ErrorState | `ds-13-basics-9.dc.html` | 2456 × 4346 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 14.1 ExplanationPanel | `ds-14-results-1.dc.html` | 2500 × 27448 | §12.9, §9.2, §9.3, §10.2, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 14.2 ResultSummary | `ds-14-results-2.dc.html` | 2500 × 25561 | §12.9, §9.2, §9.3, §10.2, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 14.3 ShareCard | `ds-14-results-3.dc.html` | 2500 × 5094 | §12.9, §9.2, §9.3, §10.2, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 14.4 CelebrationLayer | `ds-14-results-4.dc.html` | 2500 × 13216 | §12.9, §9.2, §9.3, §10.2, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 14.5 ShareCard text version and fallback | `ds-14-results-5.dc.html` | 2500 × 10557 | §12.9, §9.2, §9.3, §10.2, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 15.1 Six states | `ds-15-mascot-1.dc.html` | 2456 × 1164 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 15.2 In the four themes | `ds-15-mascot-2.dc.html` | 2456 × 1590 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 15.3 Over its fan of cards | `ds-15-mascot-3.dc.html` | 2456 × 832 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 15.4 Size, clear space and misuse | `ds-15-mascot-4.dc.html` | 2456 × 849 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 15.5 Beside text, at both text sizes | `ds-15-mascot-5.dc.html` | 2456 × 5028 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 16.1 1 Tab bar | `ds-16-native-1.dc.html` | 2080 × 3948 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.2 2 Navigation header | `ds-16-native-2.dc.html` | 2080 × 3228 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.3 3 Bottom sheet: Report a problem | `ds-16-native-3.dc.html` | 2080 × 4178 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.4 4 Menu | `ds-16-native-4.dc.html` | 2080 × 5178 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.5 5 Switch, Slider and Picker in a settings list | `ds-16-native-5.dc.html` | 2080 × 10888 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.6 6 Picker and segmented control | `ds-16-native-6.dc.html` | 2080 × 6926 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.7 7 Header search bar | `ds-16-native-7.dc.html` | 2080 × 3218 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.8 8 Alert: a destructive confirmation | `ds-16-native-8.dc.html` | 2080 × 3938 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.9 9 What the app passes, what the platform keeps | `ds-16-native-9.dc.html` | 2080 × 1261 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |

Every component board shows each state in light, dark, high contrast light and high contrast dark at the default text size, once in greyscale, and again in the four themes at the largest text size. Each section carries its annotation: role, label and state for the screen reader, the target size, the haptic and sound tokens, the motion and its Reduce Motion version, and the tokens used.

The boards are generated. Each one is rendered in a browser and checked by script before it is published: nothing leaves its frame, no text is clipped or truncated, no two text blocks overlap, and every branded control is at least 48 by 48. All 60 boards pass with no findings.

## 2. Colour

### 2.1 Layers

Primitive ramps, then semantic tokens, then component tokens (spec §12.1). Components use component or semantic tokens only.

There are 18 hue ramps of 11 steps and one neutral ramp. Every hue ramp follows the same lightness schedule, so a step number means the same lightness in every hue:

| Step | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| L* | 97 | 94 | 89 | 84 | 73 | 65 | 47 | 37 | 28 | 19 | 11 |

The ramps are made in OKLCH and fitted to sRGB. The neutral ramp is placed by hand: paper whites, warm greys and the ink `#17161C`.

### 2.2 The lightness tiers

DS-01 left a blocker: Terracotta could not be told from Wrong (finding 1). The fix is structural, and it is the idea the whole palette hangs on.

**Correct and Wrong own a band of lightness. Every category fill sits at least 15 L\* away from both, in one of two tiers. A deep paper takes white ink. A bright paper takes black ink. The ink on a category never flips between themes.**

| Theme | Correct | L* | Wrong | L* | Band kept empty | Deep papers at | Bright papers at |
|---|---|---|---|---|---|---|---|
| Light | `#008133` | 47 | `#E10018` | 47 | L* 32 to 62 | L* 28 to 28 | L* 65 to 84 |
| Dark | `#00B64E` | 65 | `#FF716A` | 65 | L* 50 to 80 | L* 47 to 47 | L* 84 to 84 |
| High contrast, light | `#006528` | 37 | `#B20010` | 37 | L* 22 to 52 | L* 19 to 19 | L* 65 to 84 |
| High contrast, dark | `#00B64E` | 65 | `#FF716A` | 65 | L* 50 to 80 | L* 37 to 37 | L* 84 to 84 |

So a category fill and a state differ in lightness before they differ in hue, which is what survives colour blindness and greyscale. Deep papers: Cobalt, Indigo, Terracotta, Teal, Magenta. Bright papers: Cyan, Tangerine, Violet, Moss, Sunflower, Rose.

### 2.3 Semantic tokens

| Token | Light | Dark | High contrast, light | High contrast, dark |
|---|---|---|---|---|
| `bg` | `#FFFFFF` | `#121116` | `#FFFFFF` | `#000000` |
| `surface` | `#F3F1EC` | `#1F1E26` | `#FFFFFF` | `#000000` |
| `surface.raised` | `#FFFFFF` | `#2A2933` | `#FFFFFF` | `#000000` |
| `surface.sunken` | `#E9E6DF` | `#0B0A0E` | `#F3F1EC` | `#121116` |
| `text.primary` | `#17161C` | `#F3F1EC` | `#000000` | `#FFFFFF` |
| `text.secondary` | `#5A5866` | `#A9A6B5` | `#3A3944` | `#E9E6DF` |
| `text.inverse` | `#FFFFFF` | `#17161C` | `#FFFFFF` | `#000000` |
| `border` | `#D9D6CF` | `#3A3944` | `#000000` | `#FFFFFF` |
| `border.strong` | `#7C7B88` | `#7C7B88` | `#000000` | `#FFFFFF` |
| `track` | `#D9D6CF` | `#3A3944` | `#E9E6DF` | `#1F1E26` |
| `brand` | `#17161C` | `#F3F1EC` | `#000000` | `#FFFFFF` |
| `brand.contrast` | `#FFFFFF` | `#17161C` | `#FFFFFF` | `#000000` |
| `success` | `#006528` | `#1ECE62` | `#004D1D` | `#73E994` |
| `success.fill` | `#008133` | `#00B64E` | `#006528` | `#00B64E` |
| `success.onFill` | `#FFFFFF` | `#17161C` | `#FFFFFF` | `#000000` |
| `success.tint` | `#D3F7DB` | `#00240A` | `#E8FBEC` | `#00240A` |
| `error` | `#B20010` | `#FF9691` | `#8A000A` | `#FFC3C0` |
| `error.fill` | `#E10018` | `#FF716A` | `#B20010` | `#FF716A` |
| `error.onFill` | `#FFFFFF` | `#17161C` | `#FFFFFF` | `#000000` |
| `error.tint` | `#FFE9E8` | `#450002` | `#FFF4F4` | `#450002` |
| `info` | `#005A99` | `#5DBBFF` | `#004479` | `#A3D8FF` |
| `info.fill` | `#0073BD` | `#0AA5FD` | `#005A99` | `#0AA5FD` |
| `info.onFill` | `#FFFFFF` | `#17161C` | `#FFFFFF` | `#000000` |
| `info.tint` | `#DDF1FF` | `#001E3F` | `#EEF8FF` | `#001E3F` |
| `warning` | `#7E4B00` | `#EAA700` | `#643700` | `#FFCA57` |
| `warning.fill` | `#EAA700` | `#FFCA57` | `#EAA700` | `#FFCA57` |
| `warning.onFill` | `#17161C` | `#17161C` | `#000000` | `#000000` |
| `warning.tint` | `#FCEDCB` | `#331500` | `#FEF6E4` | `#331500` |
| `xp` | `#794E00` | `#E4AA00` | `#5F3A00` | `#FFCA4B` |
| `xp.fill` | `#FFCA4B` | `#FFCA4B` | `#FFCA4B` | `#FFCA4B` |
| `xp.onFill` | `#17161C` | `#17161C` | `#000000` | `#000000` |
| `xp.tint` | `#FCEDC9` | `#311700` | `#FEF6E3` | `#311700` |
| `premium` | `#6D5321` | `#C8B17C` | `#583D07` | `#E2D0A5` |
| `premium.fill` | `#E2D0A5` | `#E2D0A5` | `#E2D0A5` | `#E2D0A5` |
| `premium.onFill` | `#17161C` | `#17161C` | `#000000` | `#000000` |
| `premium.tint` | `#F3EEDF` | `#2A1B03` | `#F9F6EF` | `#2A1B03` |
| `streak` | `#C24700` | `#FF9A61` | `#9C3400` | `#FFC6A3` |
| `streak.tint` | `#FFEADC` | `#3F0900` | `#FFF5ED` | `#3F0900` |
| `code.keyword` | `#0050C1` | `#B3D4FF` | `#003B99` | `#CDE3FF` |
| `code.number` | `#7B4B3C` | `#F4C8B7` | `#643628` | `#F7DCD1` |
| `code.string` | `#00625C` | `#77E4D4` | `#004B47` | `#B1EDE2` |

A status colour has four parts. The bare name (`success`) is the step for text and icons on the ground. `.fill` is the field, `.onFill` the ink on that field, `.tint` the pale wash. `streak` is an icon colour only.

**Today's scene (ADR 0137).** Ten tokens for one picture. The subject of the day's first question picks their values, and each value is a primitive. `tokens.json` has them for all 11 subjects and four themes, as `today.<domain>.<part>`; they come from the `Colours` board of the canvas "Octoday home, from zero". A bright sea is one whose category fill takes dark ink. Octo's shading is worked out from `today.octo` in the same file, under `octo`: five steps of existing ramps and six mixes.

| Token | Where the value comes from | Why it is needed |
|---|---|---|
| `today.sky` | Step 200 or 300 of a second hue; dark: 950 of the sea's hue; high contrast: `bg` | No token means a sky |
| `today.sun` | Step 50 or 100 of the sky's hue; dark: 900 of the sea's hue; high contrast: `surface.sunken` | Lifts Octo off the sky |
| `today.sea` | The subject's category fill; dark: step 800 of a deep hue, so a bright sea never glares | Its height is the daily goal |
| `today.wave` | One or two steps lighter than the sea | The water line, which shows the goal's level |
| `today.seabed` | One step darker than the sea. The same as `today.wave` for Words & Language and Entertainment in light, and for every bright sea in high contrast | The ground Play and the tab bar stand on |
| `today.onSea` | `neutral.0`; on a bright sea `neutral.950`, or `neutral.1100` in high contrast | Text and icons on the sea and the seabed |
| `today.play` | Step 300 or 400 of a bright hue; on a bright sea step 800 of a deep hue, or `neutral.1100` in high contrast | `button.primary.bg` is neutral and does not stand out here |
| `today.playLip` | Step 600 of the same hue; 950 under step 800; `neutral.700` under `neutral.1100` | The edge Play sinks into when pressed |
| `today.onPlay` | `neutral.950`; `neutral.0` on step 800 and on `neutral.1100` | Play's label |
| `today.octo` | A hue far from the sea's, on a step from 300 to 800 | Octo stays the first thing seen, in every subject |

Values of the scene that are on no scale: the floating bar is white at 16% (selected tab 20%), and at 45% (55%) on a bright sea; in high contrast neither has a fill, and `today.onSea` draws the bar's outline and the ring round the selected tab (ADR 0137, amended 2026-12-23). A seabed object is 64 points, 88 at the largest text. A pressed object shrinks to 94%.

### 2.4 Category tokens

Each domain has `fill` (the paper), `onFill` (its ink), `ink` (the hue as text or a line on the ground) and `tint` (the pale ground of its screens). Each also has a fixed icon and label.

Fills:

| Domain | Hue | Tier | Ink on it | Light | Dark | High contrast, light | High contrast, dark |
|---|---|---|---|---|---|---|---|
| Science | cobalt | deep | white | `#003B99` | `#0068EF` | `#002872` | `#0050C1` |
| Math & Logic | indigo | deep | white | `#5D00B0` | `#8C45F0` | `#420081` | `#7422D3` |
| Technology | cyan | bright | black | `#00C4E5` | `#5FE2FE` | `#00C4E5` | `#5FE2FE` |
| Food & Cooking | tangerine | bright | black | `#FF9B40` | `#FFC795` | `#FF9B40` | `#FFC795` |
| History | terracotta | deep | white | `#643628` | `#956354` | `#492419` | `#7B4B3C` |
| Geography | teal | deep | white | `#004B47` | `#007D75` | `#003532` | `#00625C` |
| Arts & Literature | magenta | deep | white | `#81005E` | `#CF0F9B` | `#5D0043` | `#A6007B` |
| Words & Language | violet | bright | black | `#BE82FF` | `#DDC8FF` | `#BE82FF` | `#DDC8FF` |
| Nature & Animals | moss | bright | black | `#B0BB51` | `#D0D887` | `#B0BB51` | `#D0D887` |
| Sports | sunflower | bright | black | `#F7CE3B` | `#F7CE3B` | `#F7CE3B` | `#F7CE3B` |
| Entertainment | rose | bright | black | `#FF6A9E` | `#FFC1D3` | `#FF6A9E` | `#FFC1D3` |

Ink step (text and line icons in the category colour on the ground):

| Domain | Hue | Tier | Ink on it | Light | Dark | High contrast, light | High contrast, dark |
|---|---|---|---|---|---|---|---|
| Science | cobalt | deep | white | `#0050C1` | `#B3D4FF` | `#003B99` | `#CDE3FF` |
| Math & Logic | indigo | deep | white | `#7422D3` | `#D6CBFF` | `#5D00B0` | `#E3DDFF` |
| Technology | cyan | bright | black | `#005F76` | `#5FE2FE` | `#00485C` | `#A7ECFC` |
| Food & Cooking | tangerine | bright | black | `#8E4100` | `#FFC795` | `#702F00` | `#FFDBBA` |
| History | terracotta | deep | white | `#7B4B3C` | `#F4C8B7` | `#643628` | `#F7DCD1` |
| Geography | teal | deep | white | `#00625C` | `#77E4D4` | `#004B47` | `#B1EDE2` |
| Arts & Literature | magenta | deep | white | `#A6007B` | `#FFBFE7` | `#81005E` | `#FFD5EF` |
| Words & Language | violet | bright | black | `#7D2AB9` | `#DDC8FF` | `#6701A0` | `#E8DBFF` |
| Nature & Animals | moss | bright | black | `#515D00` | `#D0D887` | `#3D4700` | `#E0E5B6` |
| Sports | sunflower | bright | black | `#725100` | `#F7CE3B` | `#5A3D00` | `#F7E096` |
| Entertainment | rose | bright | black | `#AD0052` | `#FFC1D3` | `#87003D` | `#FFD7E2` |

Tint:

| Domain | Hue | Tier | Ink on it | Light | Dark | High contrast, light | High contrast, dark |
|---|---|---|---|---|---|---|---|
| Science | cobalt | deep | white | `#E2EFFF` | `#001852` | `#F1F7FF` | `#001852` |
| Math & Logic | indigo | deep | white | `#EFECFF` | `#2C0059` | `#F7F5FF` | `#2C0059` |
| Technology | cyan | bright | black | `#D0F4FC` | `#00212D` | `#E7FAFE` | `#00212D` |
| Food & Cooking | tangerine | bright | black | `#FFEAD7` | `#391100` | `#FFF5EB` | `#391100` |
| History | terracotta | deep | white | `#FAEBE5` | `#2F170F` | `#FDF5F1` | `#2F170F` |
| Geography | teal | deep | white | `#D5F4EE` | `#002221` | `#E9FAF7` | `#002221` |
| Arts & Literature | magenta | deep | white | `#FFE7F6` | `#40002D` | `#FFF3FA` | `#40002D` |
| Words & Language | violet | bright | black | `#F1EBFF` | `#31024F` | `#F8F5FF` | `#31024F` |
| Nature & Animals | moss | bright | black | `#EDF0D7` | `#192000` | `#F6F8EA` | `#192000` |
| Sports | sunflower | bright | black | `#F9EEC7` | `#2D1900` | `#FCF6E2` | `#2D1900` |
| Entertainment | rose | bright | black | `#FFE8EF` | `#430019` | `#FFF4F7` | `#430019` |

### 2.5 Rules

1. **Colour is never the only signal** (A11Y-05). A result carries a word and an icon. A category carries its icon and its label. A selected thing carries a tick or a filled mark. Every component board has a greyscale proof.
2. **A fill under 3:1 against its ground is only ever a field that carries ink** (finding 5). Lines, small marks and text use the ink step. Small coloured marks get an ink edge: the XP bar (`xpbar.edge`), the current progress segment (`progress.current.border`). Board 5 shows it.

| Fill | Tier | On light ground | On dark ground | On high contrast, light ground | On high contrast, dark ground |
|---|---|---|---|---|---|
| cobalt | deep | 10.07 | 3.78 | 13.58 | **2.92** field only |
| indigo | deep | 10.04 | 3.78 | 13.56 | **2.91** field only |
| cyan | bright | **2.09** field only | 12.35 | **2.09** field only | 13.80 |
| tangerine | bright | **2.10** field only | 12.40 | **2.10** field only | 13.86 |
| terracotta | deep | 10.00 | 3.75 | 13.55 | **2.91** field only |
| teal | deep | 10.01 | 3.75 | 13.50 | **2.90** field only |
| magenta | deep | 10.02 | 3.75 | 13.58 | **2.91** field only |
| violet | bright | **2.68** field only | 12.33 | **2.68** field only | 13.78 |
| moss | bright | **2.08** field only | 12.40 | **2.08** field only | 13.85 |
| sunflower | bright | **1.52** field only | 12.39 | **1.52** field only | 13.85 |
| rose | bright | **2.69** field only | 12.37 | **2.69** field only | 13.82 |

3. **No outlines on containers**, except in high contrast, where every container and control has a 2 px edge in `border`.
4. **One shadow level**, in the light theme only, for things that float. Dark lifts by tone (`surface.raised`); high contrast lifts by its edge.

### 2.6 Contrast, measured

`checks/contrast.mjs` checks 684 pairs: every text and control pair that a component draws, in each of the four themes. Lines: text 4.5:1 and controls 3:1 in light and dark; 7:1 and 4.5:1 in high contrast. **0 failures.** The tightest pair in each theme:

- Light: `error.onFill` on `error.fill` at 4.98:1
- Dark: `category.science.onFill` on `category.science.fill` at 4.97:1
- High contrast, light: `info.onFill` on `info.fill` at 7.19:1
- High contrast, dark: `category.science.onFill` on `category.science.fill` at 7.20:1

### 2.7 Colour vision, measured

`checks/colour-vision.mjs` measures CIEDE2000 distances with normal vision and under protanopia, deuteranopia and tritanopia (Machado 2009, full severity, as in DS-01).

Pass lines, proposed here and waiting on the PM:

- A category fill against Correct and against Wrong: at least 20 in normal vision, at least 10 under every simulation, and at least 15 L\* apart.
- A category fill against another category fill: at least 10 in normal vision. Pairs closer than 10 under a simulation are named and rely on icon and label.

**0 failures in all four themes.** The tightest pair in each:

- Light: rose against Wrong, 19% above the line
- Dark: moss against Wrong, 9% above the line
- High contrast, light: terracotta against Wrong, 9% above the line
- High contrast, dark: moss against Wrong, 9% above the line

**Light**

| Fill | Correct: normal | prot. | deut. | trit. | L* gap | Wrong: normal | prot. | deut. | trit. | L* gap |
|---|---|---|---|---|---|---|---|---|---|---|
| cobalt `#003B99` | 53.2 | 54.1 | 51.7 | 20.0 | 19.0 | 47.4 | 50.4 | 63.7 | 59.7 | 19.2 |
| indigo `#5D00B0` | 55.9 | 59.1 | 53.4 | 33.8 | 18.9 | 44.9 | 55.4 | 65.5 | 42.5 | 19.1 |
| cyan `#00C4E5` | 43.1 | 46.2 | 46.0 | 25.7 | 26.1 | 74.5 | 54.4 | 51.0 | 66.0 | 25.9 |
| tangerine `#FF9B40` | 52.6 | 17.7 | 28.7 | 58.7 | 26.0 | 31.3 | 32.8 | 19.2 | 21.1 | 25.9 |
| terracotta `#643628` | 47.4 | 23.2 | 14.2 | 50.5 | 18.8 | 24.3 | 13.0 | 25.1 | 28.8 | 19.0 |
| teal `#004B47` | 26.0 | 27.6 | 28.5 | 16.7 | 18.8 | 54.3 | 21.3 | 38.9 | 56.4 | 19.0 |
| magenta `#81005E` | 76.7 | 48.2 | 31.8 | 61.0 | 18.8 | 33.7 | 42.6 | 42.0 | 28.1 | 19.0 |
| violet `#BE82FF` | 54.0 | 53.7 | 50.5 | 41.6 | 18.2 | 43.7 | 57.9 | 57.2 | 35.0 | 18.0 |
| moss `#B0BB51` | 28.5 | 21.2 | 25.8 | 33.4 | 26.2 | 57.2 | 36.4 | 17.4 | 35.3 | 26.1 |
| sunflower `#F7CE3B` | 43.0 | 28.6 | 35.3 | 52.2 | 37.2 | 52.0 | 43.1 | 25.8 | 30.8 | 37.0 |
| rose `#FF6A9E` | 76.7 | 33.8 | 24.7 | 64.1 | 18.1 | 27.8 | 38.3 | 24.7 | 20.1 | 17.9 |

**Dark**

| Fill | Correct: normal | prot. | deut. | trit. | L* gap | Wrong: normal | prot. | deut. | trit. | L* gap |
|---|---|---|---|---|---|---|---|---|---|---|
| cobalt `#0068EF` | 58.7 | 60.6 | 58.8 | 20.1 | 17.8 | 45.9 | 45.9 | 60.1 | 64.3 | 17.9 |
| indigo `#8C45F0` | 58.9 | 63.2 | 57.2 | 35.3 | 17.8 | 41.1 | 47.7 | 58.4 | 33.0 | 17.9 |
| cyan `#5FE2FE` | 39.7 | 42.8 | 43.5 | 16.0 | 19.0 | 66.9 | 36.8 | 42.0 | 69.0 | 18.9 |
| tangerine `#FFC795` | 42.7 | 12.6 | 16.7 | 50.3 | 19.1 | 26.0 | 19.0 | 11.8 | 20.9 | 19.1 |
| terracotta `#956354` | 50.9 | 26.6 | 15.8 | 54.3 | 18.1 | 21.8 | 13.9 | 20.1 | 18.2 | 18.1 |
| teal `#007D75` | 27.6 | 28.8 | 32.5 | 16.7 | 18.1 | 57.4 | 15.9 | 35.2 | 60.6 | 18.1 |
| magenta `#CF0F9B` | 91.4 | 57.6 | 37.2 | 73.0 | 18.0 | 30.4 | 42.6 | 38.8 | 13.7 | 18.1 |
| violet `#DDC8FF` | 46.9 | 45.1 | 42.0 | 36.4 | 18.9 | 33.6 | 37.9 | 40.3 | 31.4 | 18.9 |
| moss `#D0D887` | 23.1 | 12.1 | 15.8 | 30.1 | 19.1 | 48.0 | 21.8 | 10.9 | 32.6 | 19.1 |
| sunflower `#F7CE3B` | 35.1 | 12.3 | 19.5 | 48.0 | 19.1 | 43.7 | 25.9 | 15.6 | 22.0 | 19.0 |
| rose `#FFC1D3` | 61.1 | 30.9 | 24.9 | 51.8 | 19.1 | 22.4 | 26.4 | 21.8 | 21.9 | 19.0 |

**High contrast, light**

| Fill | Correct: normal | prot. | deut. | trit. | L* gap | Wrong: normal | prot. | deut. | trit. | L* gap |
|---|---|---|---|---|---|---|---|---|---|---|
| cobalt `#002872` | 48.2 | 48.2 | 45.8 | 18.0 | 17.9 | 43.4 | 45.5 | 57.0 | 52.4 | 18.0 |
| indigo `#420081` | 51.2 | 52.4 | 47.1 | 31.1 | 17.9 | 41.3 | 49.8 | 58.5 | 38.5 | 18.0 |
| cyan `#00C4E5` | 48.4 | 50.9 | 50.6 | 36.8 | 36.1 | 76.1 | 61.1 | 53.5 | 68.3 | 36.0 |
| tangerine `#FF9B40` | 56.6 | 29.5 | 40.0 | 60.8 | 36.1 | 39.5 | 40.8 | 30.8 | 29.5 | 36.0 |
| terracotta `#492419` | 42.3 | 19.6 | 12.1 | 46.2 | 17.8 | 21.8 | 12.2 | 21.3 | 25.1 | 17.9 |
| teal `#003532` | 22.9 | 24.1 | 24.3 | 14.5 | 17.7 | 48.4 | 19.5 | 33.8 | 50.2 | 17.8 |
| magenta `#5D0043` | 66.6 | 41.6 | 27.4 | 53.3 | 17.9 | 30.5 | 37.6 | 36.9 | 24.6 | 18.0 |
| violet `#BE82FF` | 56.5 | 55.2 | 53.2 | 46.4 | 28.2 | 48.1 | 59.7 | 58.3 | 39.2 | 28.1 |
| moss `#B0BB51` | 38.1 | 32.9 | 37.3 | 41.1 | 36.3 | 60.2 | 46.4 | 28.7 | 40.7 | 36.2 |
| sunflower `#F7CE3B` | 50.7 | 39.9 | 46.2 | 57.9 | 47.2 | 57.4 | 53.8 | 37.1 | 39.1 | 47.1 |
| rose `#FF6A9E` | 75.8 | 35.9 | 34.2 | 63.9 | 28.1 | 34.9 | 40.8 | 31.3 | 26.5 | 28.1 |

**High contrast, dark**

| Fill | Correct: normal | prot. | deut. | trit. | L* gap | Wrong: normal | prot. | deut. | trit. | L* gap |
|---|---|---|---|---|---|---|---|---|---|---|
| cobalt `#0050C1` | 61.4 | 62.4 | 60.9 | 28.1 | 27.9 | 49.8 | 46.9 | 63.2 | 61.7 | 28.0 |
| indigo `#7422D3` | 63.1 | 66.8 | 60.8 | 41.5 | 27.9 | 46.5 | 50.3 | 62.7 | 38.0 | 28.0 |
| cyan `#5FE2FE` | 39.7 | 42.8 | 43.5 | 16.0 | 19.0 | 66.9 | 36.8 | 42.0 | 69.0 | 18.9 |
| tangerine `#FFC795` | 42.7 | 12.6 | 16.7 | 50.3 | 19.1 | 26.0 | 19.0 | 11.8 | 20.9 | 19.1 |
| terracotta `#7B4B3C` | 55.5 | 36.3 | 25.5 | 58.7 | 27.9 | 31.1 | 22.8 | 30.4 | 26.8 | 28.0 |
| teal `#00625C` | 35.8 | 36.6 | 38.5 | 28.0 | 28.0 | 58.9 | 23.3 | 42.6 | 60.6 | 28.1 |
| magenta `#A6007B` | 90.4 | 61.1 | 40.5 | 73.3 | 28.0 | 37.0 | 44.7 | 43.3 | 23.8 | 28.1 |
| violet `#DDC8FF` | 46.9 | 45.1 | 42.0 | 36.4 | 18.9 | 33.6 | 37.9 | 40.3 | 31.4 | 18.9 |
| moss `#D0D887` | 23.1 | 12.1 | 15.8 | 30.1 | 19.1 | 48.0 | 21.8 | 10.9 | 32.6 | 19.1 |
| sunflower `#F7CE3B` | 35.1 | 12.3 | 19.5 | 48.0 | 19.1 | 43.7 | 25.9 | 15.6 | 22.0 | 19.0 |
| rose `#FFC1D3` | 61.1 | 30.9 | 24.9 | 51.8 | 19.1 | 22.4 | 26.4 | 21.8 | 21.9 | 19.0 |

The four pairs DS-01 named, in the light theme (normal vision, then the lowest simulation): Terracotta / Wrong was 6.7 and 2.8, now 24.3 and 13.0. Moss / Correct was 11.8 and 5.9, now 28.5 and 21.2. Teal / Correct was 17.0 and 3.1, now 26.0 and 16.7. Cobalt / Violet was 12.4 and 1.2, now 38.4 and 32.6.

**Category against category.** Lowest distance in normal vision: light 15.8, dark 15.4, high contrast, light 13.0, high contrast, dark 15.4. The near pairs, which are under 10 for at least one kind of colour blindness (normal, protanopia, deuteranopia, tritanopia):

Light:

| Pair | Normal | Prot. | Deut. | Trit. |
|---|---|---|---|---|
| cobalt / indigo | 15.8 | 4.7 | 3.2 | 23.1 |
| tangerine / moss | 31.2 | 3.9 | 4.2 | 25.2 |
| teal / magenta | 36.5 | 18.1 | 5.8 | 50.3 |
| tangerine / sunflower | 21.4 | 11.3 | 7.0 | 13.6 |
| cyan / violet | 37.8 | 15.0 | 7.5 | 43.2 |
| moss / sunflower | 16.0 | 8.3 | 10.4 | 19.6 |
| tangerine / rose | 38.6 | 37.4 | 21.9 | 9.0 |
| terracotta / magenta | 25.6 | 30.9 | 24.8 | 9.0 |
| cobalt / magenta | 27.1 | 9.6 | 15.2 | 49.8 |

Dark:

| Pair | Normal | Prot. | Deut. | Trit. |
|---|---|---|---|---|
| tangerine / moss | 21.5 | 4.6 | 1.7 | 18.9 |
| cobalt / indigo | 17.8 | 3.6 | 2.6 | 26.2 |
| cyan / violet | 33.4 | 3.8 | 2.6 | 36.1 |
| tangerine / sunflower | 17.4 | 14.0 | 11.1 | 3.8 |
| tangerine / rose | 25.1 | 23.3 | 17.8 | 3.9 |
| sunflower / rose | 43.1 | 33.6 | 26.2 | 7.5 |
| teal / magenta | 45.8 | 23.7 | 9.2 | 62.7 |
| moss / sunflower | 15.4 | 10.0 | 9.8 | 17.4 |

High contrast, light:

| Pair | Normal | Prot. | Deut. | Trit. |
|---|---|---|---|---|
| cobalt / indigo | 13.0 | 3.7 | 2.3 | 20.7 |
| tangerine / moss | 31.2 | 3.9 | 4.2 | 25.2 |
| teal / magenta | 32.2 | 15.5 | 4.6 | 44.2 |
| tangerine / sunflower | 21.4 | 11.3 | 7.0 | 13.6 |
| cyan / violet | 37.8 | 15.0 | 7.5 | 43.2 |
| terracotta / magenta | 22.5 | 26.8 | 21.4 | 7.5 |
| moss / sunflower | 16.0 | 8.3 | 10.4 | 19.6 |
| cobalt / magenta | 23.4 | 8.4 | 14.6 | 42.4 |
| cobalt / teal | 27.6 | 21.7 | 18.7 | 9.0 |
| tangerine / rose | 38.6 | 37.4 | 21.9 | 9.0 |

High contrast, dark:

| Pair | Normal | Prot. | Deut. | Trit. |
|---|---|---|---|---|
| tangerine / moss | 21.5 | 4.6 | 1.7 | 18.9 |
| cyan / violet | 33.4 | 3.8 | 2.6 | 36.1 |
| cobalt / indigo | 17.0 | 4.2 | 2.7 | 24.4 |
| tangerine / sunflower | 17.4 | 14.0 | 11.1 | 3.8 |
| tangerine / rose | 25.1 | 23.3 | 17.8 | 3.9 |
| sunflower / rose | 43.1 | 33.6 | 26.2 | 7.5 |
| teal / magenta | 41.0 | 21.0 | 7.6 | 56.6 |
| moss / sunflower | 15.4 | 10.0 | 9.8 | 17.4 |

Eleven hues cannot all stay apart for every kind of colour vision. That is why rule 1 holds for categories without exception.

**Accents near another colour** (reported, not asserted):

| Pair | Light: normal / lowest | Dark: normal / lowest | High contrast, light: normal / lowest | High contrast, dark: normal / lowest |
|---|---|---|---|---|
| XP gold / Sunflower | 4.1 / 1.2 | 4.1 / 1.2 | 4.1 / 1.2 | 4.1 / 1.2 |
| Warning / Sunflower | 11.2 / 7.2 | 5.2 / 1.7 | 11.2 / 7.2 | 5.2 / 1.7 |
| Streak flame / Wrong | 11.9 / 2.0 | 16.7 / 6.6 | 9.9 / 1.3 | 22.6 / 12.4 |
| Info / Cobalt | 19.9 / 15.0 | 21.4 / 15.1 | 17.3 / 13.3 | 31.7 / 25.9 |

XP gold and Sunflower are one paper in practice: XP is always the star with a number, Sports always its ball with its label. The flame is close to Wrong for deuteranopia, so it is only ever an icon beside a number, never a field and never the colour of text.

## 3. Type

Figtree sets titles, questions, answers, labels and numbers. Inter sets explanations, body copy, small text and every number that changes. Both are under the SIL Open Font Licence 1.1 and ship in the app.

| Token | Family | Weight | Default size / line | iOS AX5 | Largest drawn | Chrome cap | Use |
|---|---|---|---|---|---|---|---|
| `display` | Figtree | 800 | 34 / 40 | 60 | 68 / 80 | 54 / 64 | Results score, milestones |
| `title1` | Figtree | 800 | 28 / 34 | 58 | 58 / 70 | 45 / 55 | Screen titles |
| `title2` | Figtree | 700 | 22 / 28 | 56 | 56 / 71 | 35 / 45 | Question text (short) |
| `title3` | Figtree | 700 | 20 / 25 | 55 | 55 / 69 | 32 / 40 | Question text (long) |
| `headline` | Figtree | 600 | 17 / 22 | 53 | 53 / 69 | 27 / 35 | Answer text, card titles |
| `body` | Inter | 400 | 17 / 22 | 53 | 53 / 69 | 27 / 35 | Explanations, body copy |
| `callout` | Inter | 400 | 16 / 21 | 51 | 51 / 67 | 26 / 34 | Secondary content |
| `footnote` | Inter | 400 | 13 / 18 | 44 | 44 / 61 | 21 / 29 | Metadata |
| `caption` | Inter | 500 | 12 / 16 | 43 | 43 / 57 | 19 / 25 | Labels |
| `code` | The platform monospace: Menlo on iPhone, the system monospace on Android | 400 | 15 / 22 | 49 | 49 / 72 | 24 / 35 | Code blocks and inline code (spec §11.3) |
| `countdown` | Inter | 700 | 88 / 96 | fixed | fixed | fixed | The 3-2-1 before a timed session; fixed size, tabular figures |

- **Largest drawn** is the size every artboard uses for its largest-text frames: for each token, the bigger of the iPhone's largest accessibility size (AX5) and twice the default (Android's 200%). Design standards 1.3 names both, so the boards take the harder of the two.
- **Chrome cap**: dense chrome only (tab labels, a number inside a ring, a badge number) stops at 1.6 times. Content is never capped (spec §12.3).
- The countdown numeral is fixed at 88.
- Any number that changes while it is on screen uses tabular figures.

### 3.1 What the fonts hold (finding 4)

From the font files, by `checks/coverage.mjs`:

| Font | Has | Lacks |
|---|---|---|
| Figtree 2.002 | Basic Latin, Latin-1, 109 of 128 Latin Extended-A, tabular figures, sub and superscript digits | Greek, Cyrillic, 92 of 98 Vietnamese letters, and √ ∞ ≈ π μ Δ Ω Σ α β γ θ λ ′ ″ ‰ |
| Inter 4.001 | All of the above, Vietnamese, Greek, Cyrillic, all 34 science and maths signs tested, tabular figures | Devanagari, Arabic, CJK |
| Noto Sans 2.015 | Latin, Greek, Cyrillic, Vietnamese, Devanagari | Arabic, CJK, and √ ∞ ≈ ≠ ≤ ≥ and arrows |
| Noto Sans Devanagari, Noto Sans Arabic | Their scripts | |
| Lexend 1.007 | Latin, Vietnamese | Tabular figures, most Greek, Cyrillic |

### 3.2 Fallback rule

1. A string that Figtree can set whole is set in Figtree.
2. **A string with any character outside Figtree's set is set whole in Inter**, at the same size and weight. This avoids two faces in one line (π inside a Figtree question). The check is one lookup against Figtree's character list when content is published.
3. Devanagari uses Noto Sans Devanagari and Arabic uses Noto Sans Arabic, with line height 1.5. Arabic mirrors the layout.
4. Chinese, Japanese and Korean use the platform's face. No font is shipped for them.

### 3.3 The dyslexia-friendly font (A11Y-12)

Lexend, proposed. It replaces both families when the setting is on. It has no tabular figures and little Greek, so the timer, scores and the countdown keep Inter, and the whole-string rule still applies. OpenDyslexic was considered: it is not on Google Fonts, and the research behind letter-shape fonts is weak, while Lexend's wider spacing is the part with evidence. Its licence (OFL 1.1) is to be confirmed when the files are added in DS-12.

## 4. Space, shape, elevation, sizes

- **Space**, a 4-point grid: `xs` 4, `sm` 8, `md` 12, `lg` 16, `xl` 24, `2xl` 32, `3xl` 48. Gutter 16 on phones, 24 on tablets. Content is at most 640 wide.
- **Radius**: `sm` 8, `md` 12, `lg` 16, `xl` 24, `pill`, and three cut-paper radii, clockwise from the top left, for a paper in a category colour: `cutPaper` 28 22 30 20 on the hero card, `cutPaperM` 21 17 23 15 on cards and tiles, `cutPaperS` 17 13 18 12 on bands and swatches.
- **Elevation**: one level, `float`. Light: `0 1px 2px rgba(23,22,28,0.08), 0 6px 16px rgba(23,22,28,0.06)`. Dark: none, the raised surface is the lift. High contrast: none, the border is the lift.
- **Sizes**: the platform minimum is 44 pt on iPhone and 48 dp on Android; branded components use one minimum on both, `targetBranded` 48, at least 8 apart. Avatars 32, 40, 64, 96. The thin progress bar is 4 high and the XP bar 12. Buttons S 36 (its target is 48 through 6 of hit slop on each side), M 48, L 56. Answer buttons: at least 64; in the session 80 pt on iPhone and 88 dp on Android; 96 with "Larger answer buttons" (A11Y-07 asks for 56).

## 5. Motion, haptics, sound

| Token | Value | Use |
|---|---|---|
| `instant` | 100 ms, or the snappy spring | Press feedback |
| `fast` | 150 ms | Chips, toggles, small state changes |
| `base` | 250 ms | Elements entering or leaving, content changes |
| `slow` | 400 ms | XP bar fill, progress |
| `celebrate` | 1000 ms (800 to 1200) | Confetti, level up, milestones |
| `snappy` | damping 20, stiffness 300 | Buttons, selection |
| `gentle` | damping 18, stiffness 150 | Cards, sheets content |
| `bouncy` | damping 10, stiffness 180 | Rewards, badges |
| `idle` (ADR 0137) | 4000 ms, repeated | Octo breathing on Today: no other token repeats slowly. Reduce Motion: still |
| `stagger` (ADR 0137) | 60 ms | The wait between one answer mark and the next on Octo's arms. Reduce Motion: all together |

Only transform and opacity change. Motion explains a change of state. It celebrates only named rewards: a perfect score, a streak milestone, a level up, a badge. **Reduce Motion:** Movement becomes a fade of at most 150 ms; no parallax, no particles. Each component states its own Reduce Motion version in the table in section 6 and on its board.

| Haptic | When | Call |
|---|---|---|
| `selection` | Option tap, chip toggle | `selectionAsync()` |
| `tap` | Primary button | `impactAsync(Light)` |
| `correct` | Correct answer | `notificationAsync(Success)` |
| `wrong` | Incorrect answer | `notificationAsync(Error)` |
| `tick` | Each of the timer's last 3 s | `impactAsync(Light)` |
| `milestone` | Level up, streak milestone, badge | `notificationAsync(Success) then impactAsync(Heavy)` |

At most one haptic per 100 ms; the user toggle and the system setting are respected.

Sounds: `tap`, `correct`, `wrong`, `tick`, `countdown`, `streak`, `levelUp`, `celebrate`. At most 400 ms except celebrate; loudness-normalized; mixes with other audio; every sound is paired with a visible change (A11Y-13).

## 6. Components

All of spec §12.9's MVP components, one sub-section per artboard. Each lists what the board's annotation says: the role, label and state for the screen reader (A11Y-01), the target, the haptic and sound, the motion and its Reduce Motion version, and the tokens. The states themselves are on the artboards.

Native parts (board 16) are the platform's own: tabs, headers, sheets, menus, pickers, switches, sliders, the search bar and alerts. The app passes colour and content and does not restyle them.

### Board 8 AnswerButton and QuestionView

#### 8.1 AnswerButton: text

A white tile on the category tint. The trailing ring says "pick one" and becomes a tick disc (selected), a lock (locked), then the result. A choice goes from a 3 pt ink edge (selected) to solid ink (locked) to its result, and every result carries a word and an icon as well as its colour. At accessibility sizes the mark moves above the text, beside the caption, so the answer has the full width.

- **Role, label, state:** button. Label: the caption, if any, then the answer text. States exposed: idle: "Mercury", button. selected: "Jupiter", button, selected. locked: "Jupiter", selected, dimmed (not actionable while grading). After the reveal every tile is dimmed and keeps its result in its label, so moving back over them reads: chosen and right "Correct, your answer. Jupiter."; chosen and wrong "Incorrect, your answer. Saturn."; the right one not chosen "Correct answer. Jupiter."; the rest "Earth", dimmed. disabled: dimmed. Drawn with a 2 pt dashed border.strong edge in every theme, as a disabled Button (13.1), so it reads apart from idle in high contrast too. Announced once at the reveal: "Correct. Jupiter." or "Incorrect. The answer is Jupiter." When time runs out with nothing chosen (TIMEOUT, §9): "Time’s up. The answer is Jupiter."
- **Reading order:** button, one item: caption (if any), then the answer text; the mark and key hint are hidden. Example: "Correct, your answer. Jupiter." State: see above.Focus stays on the tile through select, lock and reveal.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): full width, minimum height 64 (A11Y-07 asks for 56). The session stretches the four tiles to 80 pt on iPhone and 88 dp on Android; "Larger answer buttons" sets 96. Tiles are 12 apart.
- **Haptic and sound:** **selection** on tap, then **correct** or **wrong** at the reveal, with the sound of the same name. On a timeout nothing was tapped: only **wrong** at the reveal. Sound is never the only signal: the caption, the icon and the colour change with it.
- **Motion:** Press: scale 0.98 (**instant**, **snappy**) and a 12% veil of the tile’s own ink over the whole surface. Reveal: the result layer fades in (opacity, **fast**) and the mark scales from 0.6 to 1 (**snappy**).
- **Reduce Motion:** Press: the veil alone. Reveal: the result layer fades in over 150 ms; no scale.
- **Keyboard:** With a hardware keyboard each tile shows its key, 1 to 4; the focused tile has a 3 pt focus.ring, 3 pt outside its edge (A11Y-11). Without one, no keys are shown.
- **Tokens:** answer.* (pressed is the veil over answer.idle.bg; there is no pressed fill token), focus.ring, brand.contrast (tick on the selected disc). Text headline; caption at 700. Padding 12 and 16; caption to text 4. Radius lg; keycap radius sm. Shadow: the one float level, light theme only.

#### 8.2 AnswerButton: image

Two to a row at the default text size, one to a row at the largest. The label under the picture is always shown, and the picture carries alt text (A11Y-10). Every state of the text variant is drawn on the picture. Locked keeps the picture: the tile turns ink, so an 8 pt ink frame closes round the picture, and the lock disc sits in the caption strip. A picture that is slow or fails never blocks the answer: its label is still there and still a target.

- **Role, label, state:** button. Label: the caption, if any, then the answer text, then the alt text: "Correct, your answer. Jupiter. Jupiter, drawn as a paper cut-out." States and announcements as the text variant (8.1). Loading: the label alone plus "picture loading". Failed: the label, then "Picture not loaded" and the alt text.
- **Reading order:** tile 1, one item: caption, answer text, alt text (the picture, mark and key hint are not separate)tiles 2 to 4, the samebutton "Reload pictures", only when a picture failedWhen a picture arrives in place, focus stays where it is and nothing is announced.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): each tile is at least 150 pt wide and taller than it is wide; the whole tile is the target. Tiles 12 apart. "Reload pictures" is the tertiary button (13.1): a 48 box, 12 below the grid.
- **Haptic and sound:** Tiles as the text variant: **selection**, then **correct** or **wrong**. "Reload pictures": **selection**.
- **Motion:** As the text variant; the veil covers the picture too. A picture that arrives fades in over its placeholder (opacity, **fast**).
- **Reduce Motion:** As the text variant. The placeholder does not pulse.
- **Media states:** Loading: the placeholder in skeleton.bg at the picture’s own size (known before it loads), so nothing moves when it lands. After 2 s: "Still loading" in the same 4:3 box (the timer’s own paused state, board 9, says the time waits), so the tile keeps its height at every text size (PROPOSED, map question 23: the timer waits up to a ceiling DS-04 sets). Failed, or past the ceiling: the alt text in the picture’s place and one "Reload pictures" under the grid. The failed box keeps at least the picture’s size; at the largest size the alt text can need more, and it grows once, at the end of the wait: the alt text is content and is never cut. Buttons follow 13.2: at accessibility sizes the leading icon is dropped and the label shows alone.
- **Tokens:** answer.*, skeleton.bg, text.primary, text.secondary, button.tertiary.text, focus.ring. Label headline; caption and placeholder text caption at 700; alt text footnote. Padding 8, 8, 12. Radius lg; picture md.

#### 8.3 QuestionView

The question card is the category fill, with slightly uneven corners, on its own category tint. A deep paper takes white ink and a bright paper takes black ink in every theme; Sports, the palest fill on its tint, is drawn here. Blocks follow the question text in authored order. This section draws text and image blocks; maths is an SVG made at publish and code arrives as tokens that the device colours (ADR 0063): both are on 8.5.

- **Role, label, state:** The question text is a heading. When the question changes, focus moves to it (A11Y-02). The category icon is decorative; the label beside it is text. The image block is an image whose label is the block’s alt text (A11Y-10).
- **Reading order:** heading, one item: "Question 2 of 8. Geography. Which river is shown on this map?" (counter, category label and question text grouped; the icon hidden)image: "Map: a long river crossing a desert to a delta on the sea." While loading or slow: the alt text, then "loading". Failed: "We couldn’t load the picture. It shows: Map: a long river crossing a desert to a delta on the sea."button "Reload picture", only when failedthe answers, 1 to 4 (8.1)When the picture arrives, focus stays and nothing is announced.
- **Layouts:** Short: title2. Long (more than 90 characters): title3. It never goes below body. The card grows with its text and scrolls above the answers when the two no longer fit (§9.2). At the largest size the picture, its placeholder and its failed state run to the card’s edges, so the picture grows with the card instead of staying a strip.
- **Text scaling:** The category label and the counter carry a name and a count, so they scale as content, uncapped (decision 7). No other place on this card shows them uncapped, so they cannot take the chrome cap; at the largest size they take two lines.
- **Target:** The card itself is not a control. "Reload picture": tertiary button (13.1), at least 48 × 48 (pt on iPhone, dp on Android), start-aligned inside the card. At accessibility sizes it drops its leading icon (13.2). Loading and slow keep the picture’s 300:130 box at every size (slow says only "Still loading"; the timer’s paused state says the time waits), so the answers do not move; failed keeps at least that box and grows only if the alt text needs more.
- **Haptic and sound:** "Reload picture": **selection**. Nothing else on the card is tappable; pinching the picture plays none (a gesture, not a tap). **selection** beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two.
- **Motion:** A new question: the card fades and rises 8 pt into place (opacity and transform, **base**, **gentle**), inside the 300 ms budget of §15.2. The picture: pinch to zoom in place (transform, follows the fingers), back to fit on release (**gentle**). A picture that arrives fades in (opacity, **fast**).
- **Reduce Motion:** The card fades in over 150 ms; it does not move. The picture returns to fit with no spring. The placeholder does not pulse.
- **Tokens:** question.card.bg, question.card.text, question.ground, skeleton.bg, text.primary, text.secondary, button.tertiary.text. Radius cutPaper (28 22 30 20); picture md. Padding 16, 24, 24. The ground (the screen’s tint) is drawn to the panel’s edges; the 16 around the card is the phone gutter.

#### 8.4 Accessibility settings and sizes (A11Y-12)

Larger answer buttons and the dyslexia-friendly font are settings; both can be on at once, in any theme and at any text size. Lexend is the widest face, so its largest-size panels are the hardest case on this board.

- **Larger answer buttons:** Minimum height 96 pt and the text one step up, title3 (55 at the largest size).
- **Dyslexia-friendly font:** Lexend replaces Figtree and Inter. The timer, scores and the countdown keep Inter, because Lexend has no tabular figures (board 6). Code keeps the platform monospace; published maths keeps its own glyphs.
- **Largest text:** As 8.1: the mark moves above the text, so a Lexend word of about ten letters still fits a line at 53 pt. Long words break between syllables (hyphenation on), never mid-letter-pair.
- **Role, label, state:** As 8.1; the settings change no label or state.
- **Reading order:** As 8.1: one item per tile.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android); with larger buttons, 96 high.
- **Haptic and sound:** As 8.1.
- **Motion:** As 8.1.
- **Reduce Motion:** As 8.1.
- **Tokens:** answer.*, size.answerLarger, size.answerMinHeight, size.answerSessionIphone, size.answerSessionAndroid, type.family.dyslexia.

#### 8.5 QuestionView: content blocks

Spec §11.3 and QT-04: prompts and options hold structured blocks. Maths arrives as an SVG made at publish (MathJax, mhchem for chemistry); its ink is the text colour of whatever holds it, so it is white on a deep paper, black on a bright one and follows an answer’s state. Code arrives as tokens and the device colours them in the platform monospace. Nothing that decides the answer is hidden without a cue: maths scales with the text and a formula wider than the card scrolls in its own row with an indicator, code wraps at accessibility sizes and scrolls with an indicator only at the default size. The audio block is n/a in the MVP: audio_prompt is a V1 question type (spec §7.4), so no audio block reaches a device before V1; its player and transcript are designed then.

- **Role, label, state:** Math: image; label = the block’s spoken text, written as a person would say it ("3 times 10 to the power of 8"). It comes from the publish step; how it is made is open in ADR 0063 (BE-04, FE-04). A math row that scrolls: the image plus the hint "Swipe to see the rest". Code: a group "Code, Python", then the source read line by line (a wrapped line is still one line). Quote: text, preceded by "Quote". List: list, "3 items", each item text. Inline marks are read as text; sub- and superscripts in the spoken form of the publish step (as for maths). Link: link, label its text, hint "Opens in the in-app browser" (SEC-08); states: focused.
- **Reading order:** heading: counter, category, the first paragraph (inline marks inside it read in place)each later block in authored order: math image (and its hint when it scrolls); code group (language, then lines); quote; list and its items; paragraph with its link (the link is its own stop)the answers, 1 to 4; an answer holding maths or inline code reads its spoken text in lineA row scrolled by the keyboard keeps focus; nothing is announced.
- **Hyphenation:** Body text hyphenates (iOS hyphenationFactor, Android hyphenationFrequency) in the content’s language, set on every string (lang); a word the dictionary does not split, such as Encyclopaedia, gets soft hyphens at publish. Drawn here with soft hyphens.
- **Target:** Link: on its own line, text 22 high; hit slop makes it at least 48 × 48 (pt on iPhone, dp on Android), and it sits 8 or more from any other target. A row that scrolls is one scroll region; with a hardware keyboard it takes focus (3 pt focus.ring, 3 pt outside) and the arrow keys scroll it (A11Y-11). Answers as 8.1.
- **Haptic and sound:** Link: **selection**. Scrolling: none (a gesture, not a tap). Answers as 8.1.
- **Motion:** Link pressed: the 12% veil of its ink on its line box, at once (**instant**); inline text does not scale. Blocks arrive with the card (8.3). Scrolling is the platform’s; the indicator’s thumb moves with it (transform).
- **Reduce Motion:** Link: the veil, as drawn. The rest as 8.3.
- **Focus:** Link: a 3 pt ring 3 pt outside its line box, in focus.ring on a bright paper or a plain surface, and in the paper’s onFill (question.card.text) on a category paper, where brand would vanish on a deep fill.
- **Maths fit:** Maths is content: its height is 2.8× the text size (a fraction in a question), 3× (in an answer), 2.2× (a series), 1.4× (one line) at every text size, never smaller. A formula that fits the card (310 on a 390 pt phone) is shown whole. One wider than the card at the current size scrolls sideways in its own row, starting at its left edge, with the scroll indicator under it and the hint "Swipe to see the rest". Tapping a formula opens it in the same zoom view as a picture (pinch to zoom, §11.3). Authoring rule for BE-04 and the admin: a long formula is broken at its relation signs at publish (MathJax line breaking), so most rows never scroll.
- **Scroll indicator:** On a category paper (maths rows): drawn in the paper’s onFill (question.card.text): the track is a 2 pt outline bar, the thumb solid and as wide as the share in view, so they differ by shape; 8 high (size.progressBar 4 plus the 2 pt edge). onFill on its fill is at least 4.97:1 in every theme and domain (contrast.txt lines 238 and 246, dark Science and Math; 8.59:1 for Technology in light, line 84). On a neutral ground (code.bg): a size.progressBar (4) bar in track with a brand thumb, and a 2 px border.strong edge in high contrast: brand on surface.sunken 14.43:1 light, 17.49:1 dark, 18.60:1 and 18.79:1 high contrast (lines 38, 208, 378, 548). It stays visible while there is more to see; the thumb moves with the scroll (transform).
- **Code fit:** Type code: 15 at default, 49 at the largest. Default size: lines keep their shape; a line longer than the block scrolls sideways with the indicator. Accessibility sizes: lines soft-wrap between tokens (a token never breaks); a continuation hangs by four characters and starts with ↪ in code.comment, so it cannot be mistaken for Python’s own indent (the mark is hidden from the screen reader); the block runs to the paper’s edges; nothing scrolls. Inline code: the size of the text around it, in the monospace, on code.bg; it wraps only at its spaces.
- **Code colours:** Roles never rest on colour alone: keywords also weight 700, comments also italic, strings keep their quotes, numbers are digits. The language name sits above the block in code.comment.
- **Tokens:** code.bg, code.text, code.keyword, code.string, code.number, code.comment, type.scale.code, type.family.mono (CSS stand-in: ui-monospace, Menlo, monospace), track, brand, border.strong, size.progressBar, focus.ring, question.card.*, question.ground. Code block radius md, padding 12 and 16 (12 at accessibility sizes); inline code radius sm, padding 0 and 4. Quote rule 4 in question.card.text. Hanging indent and code indentation are counted in characters.

### Board 9 TimerRing, TimerBar and ProgressSegments

#### 9.1 TimerRing

A 40 pt ring at the trailing end of the header with the seconds left inside it, so the time is always text (A11Y-04). In the last 5 s the arc turns to the warning colour, thickens from 4 to 6 and the number sits on a filled disc: three changes, one of them colour. Paused swaps the number for a pause mark. Extended time adds “×1.5” or “×2” as text under the ring (under, not beside, so it never takes width from the progress segments); Untimed draws no ring at all. In the session header the ring and the TimerBar appear together (spec §9.2): the seconds are text once, in the ring; the bar under the row is the burn-down shape only.

- **Role, label, state:** One element, role timer (iOS: updates-frequently trait; Android: live region off). Label “Timer”; value worded one way everywhere: “12 seconds left”, “1 second left” (Intl plural rules), “Paused, 9 seconds left”, “Time’s up”. It reads “Timer, 12 seconds left”. The value updates once a second while a screen reader runs (§10.3) but is only announced at three moments, in the same words: “5 seconds left” when the warning starts, “Paused, 9 seconds left” and “Time’s up”. Extended adds “Extended time, 1.5 times as long” to the label. Untimed: no element.
- **Target:** Not a control: the ring does nothing when tapped. 40 pt at the default size, 64 at the largest (chrome, capped at 1.6×).
- **Capped seconds (rule 1.3):** The seconds are chrome, capped at 1.6× (21 pt at the largest size, beside a 53 pt question). The same value is readable uncapped in three places: the screen-reader value (“12 seconds left”); on iPhone the large content viewer on a long press on the ring (the ring sets `showsLargeContentViewer` with the seconds as its title, so the system shows “12” at its own large size while the finger is down); on Android, which has no large content viewer, the TalkBack value and the three spoken moments. **For DS-04:** with “Larger answer buttons” or an accessibility text size, the session may offer the TimerBar with its seconds as an uncapped line of text (“12 seconds left”, content type) for a sighted player at Android’s 200%, if DS-04 chooses it. The ring is not a control, so the long press opens nothing else. “×1.5” and “×2” name a setting the player chose, not a live value, so they are capped chrome like the seconds (19 pt at the largest size). They read uncapped in Settings, Timer (“Extended, 1.5 times”) and in the ring’s screen-reader label (“Extended time, 1.5 times as long”).
- **Track:** timer.track (the track token). In light and dark the empty track is faint by design (1.25:1 on the light tint, 1.48:1 on the dark): the time is always in words inside the ring, so time up reads as “0”. In the two high-contrast themes the track is a pale (light) or deep (dark) neutral that every fill clears at 8:1 or more (warning 8.1:1 and paused 9.1:1 in high contrast, light; 10.9:1 and 13.2:1 in high contrast, dark), and it carries a 2 px border.strong edge on both sides.
- **Haptic and sound:** **tick** haptic and **tick** sound once in each of the last 3 s, paired with the number changing (A11Y-13). None while running or paused.
- **Motion:** Running: the arc sweeps a frame at a time on the UI thread from a Reanimated shared value (ADR 0035), linear over the limit. Warning start: the arc’s stroke width steps from 4 to 6 in the same frame as its colour change, with no tween (the stroke is the TimerRing’s one exception to rule 3.2, ADR 0035, and it is set, not animated); the disc fades in (opacity, **fast**) and pulses once a second, scale 1 to 1.08 and back (transform, **fast**). Time up: nothing moves; the session reveals.
- **Reduce Motion:** The arc steps once a second instead of sweeping (drawn above). No pulse in warning: the disc appears with a 150 ms fade and stays still. The number is unchanged, so the time stays readable as text.
- **Extended and Untimed (D13, A11Y-08):** The ring measures the player’s own limit (×1.5 = 30 s, ×2 = 40 s for a 20 s question). The speed bonus is still measured against the Standard limit; the ring does not show that line, so it never suggests that waiting costs points.
- **Tokens:** timer.track, timer.running, timer.warning, timer.paused, warning.fill, warning.onFill, text.primary, text.secondary, border.strong (high-contrast track edge). Number: footnote, Inter 700, tabular, chrome. Extended label: caption 700, content.

#### 9.2 TimerBar

A full-width 6 pt bar under the header row that burns down with the ring (spec §9.2). In the header it is the shape only: track and fill, no seconds and no slot for them, because the ring beside it already shows the seconds as text; the seconds are never written twice. In the last 5 s it turns to the warning colour and grows to 8 pt with the ring; paused greys it; extended runs the same bar over the longer limit; Untimed hides it with the ring. A named variant, “TimerBar alone”, carries its own seconds for a layout without the ring.

- **Role, label, state:** In the header: hidden from the screen reader; the ring is the one element with role timer. TimerBar alone: it takes over the ring’s role, one element, role timer, label “Timer”, value in the same words (“12 seconds left”, “1 second left”, “Paused, 9 seconds left”, “Time’s up”) and the same three announced moments. Untimed: not drawn.
- **Target:** Not a control. In the header the track is the full content width, 358 pt on a 390 pt iPhone, at both sizes and in every state; 6 pt high (8 in the warning). TimerBar alone: the content width less the fixed seconds slot (24 pt, 62 at the largest size) and its 8 pt gap: 326 pt at the default size and 288 at the largest (measured), the same in every state, so the fill never jumps.
- **Haptic and sound:** In the header: none of its own; the ring’s **tick** covers both. TimerBar alone: it takes over the **tick** haptic and **tick** sound once in each of the last 3 s.
- **TimerBar alone (variant):** For a layout without the ring, which DS-04 may choose at accessibility text sizes or with “Larger answer buttons”. The seconds sit at its end in a slot of fixed width in every state (plain while running, on the warning disc, the pause mark while paused, “0” at time up), so the slot never appears or disappears and the track keeps its length. Here the seconds are content, uncapped (footnote 700, 44 pt at the largest size), which gives a sighted player at Android’s 200% a readable clock. Drawn under the header states above; never drawn with a ring.
- **Motion:** The fill is drawn full width and scaled on x from 1 to 0 about its leading edge (transform, linear over the limit). The bar is drawn 8 pt tall and scaled to 0.75 on y until the warning, when it scales to 1 (transform, **fast**).
- **Reduce Motion:** Steps once a second with the ring; the warning thickness changes without a transition.
- **Track:** timer.track. In light and dark the empty track is faint by design (time up shows the track alone); the ring beside it, or the seconds at its end when alone, hold the time in words. High contrast: the pale or deep neutral track that every fill clears at 8:1 or more, with a 2 px border.strong edge.
- **Tokens:** timer.track, timer.running, timer.warning, timer.paused, border.strong (high-contrast edge); alone adds warning.fill, warning.onFill and text.primary for the seconds.

#### 9.3 ProgressSegments

One pill per question, 16 pt high so it can carry a mark, 4 pt apart, sharing the width. Four shapes that read in greyscale: solid with a tick (correct), outline with a cross (incorrect), the category fill with an ink edge (current), and an empty outline (upcoming). The current segment pairs any fill, bright or deep, with an ink edge, so it holds on every tint. Drawn at 5, 6, 8 and 10 questions.

- **Role, label, state:** One element, role image (iOS: a single accessibility element; Android: one node). Label: “Question 3 of 8. 2 correct, 0 incorrect.” At the end: “8 of 8 answered. 6 correct, 2 incorrect.” The segments are not read one by one.
- **Target:** Not a control. Widths in the real header, with points present, on a 390 pt iPhone: see the header section below (14 pt at 10 questions, where a segment becomes a disc that still carries its mark; 31 pt at the largest text size, where the row takes its own line).
- **Haptic and sound:** None: the answer’s own **correct** or **wrong** covers it.
- **Motion:** On reveal the segment’s fill fades in (opacity, **fast**) and its mark scales from 0.6 to 1 (transform, **snappy**). The next segment’s fill and edge fade in as the question changes (opacity, **fast**).
- **Reduce Motion:** Fills and marks fade in over 150 ms; nothing scales.
- **Tokens:** progress.upcoming.border, progress.current.bg (category.<domain>.fill), progress.current.border, progress.correct.bg, progress.correct.mark, progress.incorrect.border, progress.incorrect.mark. Radius pill.

#### 9.4 In context: the session header

Exit, progress, timer and points in one row at the default size, as spec §9.2 draws the top bar, and the full-width timer bar under it. The seconds are text once, in the ring; the bar is the burn-down shape only. The stand-in spans the panel edge to edge with 16 pt gutters, as the top bar spans a 390 pt screen. At the largest text size the row splits: Leave quiz, the ring and the points on the first line, the segments full width on the second, so each segment stays wide enough to carry its mark.

- **Reading order:** 1. Leave quiz: button, “Leave quiz”. 2. Progress: image, “Question 3 of 8. 1 correct, 1 incorrect.” 3. Timer: timer, “14 seconds left” (not present when Untimed; extended adds “Extended time, 1.5 times as long”). 4. Points: text, “340 points” (Intl plural rules: “1 point”, “340 points”). The timer bar is hidden: the ring is the one timer. Then focus moves to the question text (A11Y-02). When the next question arrives in place, focus moves to its text; the header keeps its order and only the timer’s three moments are announced.
- **Target:** Leave quiz: at least 48 × 48 (pt on iPhone, dp on Android). The visible disc is 36 pt; 6 pt of hit slop on each side makes up the 48 (the leading 6 pt reach into the gutter). At the largest size the disc is 58 and is its own target. 8 pt to the segments.
- **Segment widths, points present (measured):** Default size, 390 pt iPhone: 5 questions 37 pt with “×2” (46 when Untimed), 6 questions 29, 8 questions 20, 10 questions 14.3 with “×1.5” and 1,180 points and 14.9 with “×1.5” and 2,250 (the extended label sits under the ring, so it takes no width from the segments). Largest size, two rows (Leave quiz, the ring with “×1.5” under it and the points on the first; the segments full width on the second): 5 questions 67, 6 questions 54, 8 questions 39, 10 questions 31 with “×1.5” and 2,250. Nothing clips. With “×1.5” capped (19 pt) the first row at the largest size is 89 pt tall (64 without it; the uncapped label made it 121). The timer bar under the row is the full content width, 358 pt at both sizes and in every state, with no seconds. The points slot is the score’s own width; the widest score (2,250, ten perfect fast answers) is drawn.
- **Points (§9.2):** A solid star and the session score, Inter 700, tabular, scaled as content (uncapped: it is a count). It changes at each reveal by cross-fading to the new value (opacity, **fast**); under Reduce Motion the same fade.
- **Haptic and sound:** Leave quiz is an icon-only button, not the primary, so it fires **selection** on tap; the exit confirmation then opens and its buttons carry their own. Nothing else in the header is tappable. `selection` beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two.
- **Pressed:** Leave quiz: the disc scales to 0.98 (**instant**, **snappy**) under a 12% veil of text.primary (drawn last). Reduce Motion: the veil alone.
- **Untimed:** No ring and no bar: the segments run to the points and the question moves up by the bar and its gap. Nothing says “Untimed” in the header; the setting is chosen in Settings, Play, whose description says speed still earns points (D13).
- **Tokens:** question.ground (category.<domain>.tint), surface.sunken, text.primary (Leave quiz, its veil, the points), and the three components’ tokens. Size: targetBranded.

### Board 10 DailyCard, QuizCard and ChallengeCard

#### 10.1 DailyCard on a deep paper (Science)

All DLY-04 states, plus press, keyboard focus, the load failure condition and long text. A deep paper takes white ink. The button is Button 13.1 with the paper turned inside out: an onFill capsule with fill-coloured text, which keeps 4.97:1 or more in every theme. This card is the one every other board copies.

- **Role, label, state:** A group (section) named "Today’s quiz" with two stops: the text, read as one item, then the button. The text is read title, subject line, meta, in that order in every state. Available: "Today’s quiz. Science and 4 more subjects. 8 questions, about 2 minutes." then button "Play today’s quiz". In progress: "In progress. Question 3 of 8. Open until midnight. Your answers are saved. 2 of 8 answered: 1 correct, 1 incorrect." then "Continue quiz". Completed: "6 of 8 correct. Done for today. 6 correct, 2 incorrect. 12 days in a row. Your rank shows when this result syncs. Saved on this device. Syncs when you’re back online." then "Share result", "Review answers". Error: "Today’s quiz. We couldn’t load today’s quiz. Check your connection and try again." then "Try again". When the rank arrives it is announced once, politely: "Better than 72% of players today".
- **Reading order:** 1. The text, one item: the title (heading; in progress led by its tag, "In progress"), the subject line ("Science and 4 more subjects", "Open until midnight…", "Done for today"), the meta (the length; the cells' label and "2 of 8 answered"; the streak, rank and sync lines). 2. The primary button (button, its label). 3. In completed, "Review answers" (button). The same order in every state and at every text size, whatever the drawing puts first. Hidden: the mascot, the fan, every icon. When the state changes in place (in progress to completed), focus stays on the group and its new title is announced.
- **In progress:** Said as on every card: the StatusTag (outline, here in the paper’s onFill ink) "In progress", the answers so far (the cells, DLY-04) and "2 of 8 answered". Then the fact of when it ends: "Open until midnight" is the end of the daily’s date in the player’s own time zone (DLY-02, DLY-04); after it the card moves to next unlock.
- **Countdown:** Shown as "7 hr, 42 min" (Intl.DurationFormat, short English), tabular figures, updated each minute (not each second, so nothing ticks). Read as "Next quiz in 7 hours, 42 minutes"; singular "1 hour, 1 minute" (L10N-09). At 00:00 local time (DLY-02) the card becomes available. The compact state is PROPOSED (map question 7).
- **Largest text:** The primary action sits directly under the title; the subject line, the cells and the meta lines follow, and the art closes the card at 96 pt. Buttons stack full width, lose their leading icon and take radius xl instead of pill, so a two-line label does not become an oval. The reading order does not change: the text, then the button.
- **Replay (DLY-03):** Replay in practice mode is on the results screen and in review (DS-04), not on the card.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android). Primary button full width, 56 pt high. "Review answers" and "See today’s result" are the tertiary button (13.1): a 48 pt box, start-aligned, 8 pt below the primary. At the largest text size buttons grow with their text.
- **Haptic and sound:** **tap** on the primary button; **selection** on "Review answers" and "See today’s result". No sound. The rank and the sync line change without haptic or sound. **selection** beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two.
- **Motion:** Press: the button scales to 0.98 and a 12% veil of its own ink covers it (**instant**, **snappy** spring); this is Button 13.1 in the paper’s colours. Change of state: the content cross-fades (opacity, **base**). The rank fades into its held slot (opacity, **base**); the slot keeps its height. The sync line fades out when the outbox empties (opacity, **fast**).
- **Reduce Motion:** No scale on press: the 12% veil alone shows it. Every change is a fade of at most 150 ms. The mascot is a static image in every state.
- **Weight on Today:** One primary on Today: the DailyCard owns it while it has an action that plays (Play today’s quiz, Continue quiz). In the visit in which the player finishes the daily, the completed DailyCard keeps “Share result” as Today’s one primary, and the cards below stay secondary. From the next visit that day the compact countdown card (PROPOSED, map question 7) carries no primary: its one action, “See today’s result”, is the tertiary. Then the first playable card below takes the primary: “Your turn” first, then Continue quiz. DS-04 lays this out.
- **Focus:** The ring is always drawn on the ground it stands on, with 3 pt of that ground showing between the component and the 3 pt ring. The capsule sits inside the paper, so its ring is the paper’s onFill, measured against the paper (contrast.txt): Science 10.07:1 light, 4.97:1 dark, 13.58:1 high contrast light, 7.20:1 high contrast dark. A ring on the app’s ground is focus.ring (brand on bg: 17.98:1 light, 16.65:1 dark, 21.00:1 in both high-contrast themes). It is never measured against a paper it does not stand on.
- **Offline (RES-05, OFF-03):** A finished daily waiting in the outbox shows "Saved on this device. Syncs when you’re back online."; it never blocks Share or Review. It goes when the outbox is empty; the rank then fills in (map D8).
- **Tokens:** category.<domain>.fill, category.<domain>.onFill (card, text, mascot, cells, buttons), focus.ring; radius cutPaper (the card), cutPaperM (compact countdown card), sm (cells), pill / xl (buttons); size buttonL, buttonM, progressBar (upcoming cell mark); type title1, display (score), callout, footnote, body, headline; space xl, lg, md, sm, xs.

#### 10.2 DailyCard on a bright paper (Sports)

The same card on a bright paper, which takes black ink. Ink, mascot and button flip with the paper, never with the theme.

- **Role, label, state:** As on the deep paper.
- **Reading order:** As on the deep paper: the text (title, subject line, meta) as one item, then the button.
- **Focus:** As on the deep paper: 3 pt of the paper, then a 3 pt ring in the paper’s onFill, measured against the paper (contrast.txt, Sports): 11.86:1 light and dark, 13.85:1 in both high-contrast themes.
- **Why two papers:** The lead category changes daily, so the card is drawn on both tiers. On a bright paper the capsule is ink with yellow text; on a deep paper it is white with blue text.
- **Target:** As on the deep paper: at least 48 × 48 (pt on iPhone, dp on Android).
- **Haptic and sound:** As on the deep paper.
- **Motion:** As on the deep paper; the veil is the capsule’s own ink (the yellow text colour on this paper).
- **Reduce Motion:** As on the deep paper.
- **Tokens:** As on the deep paper.

#### 10.3 QuizCard S: list row

One row per quiz in a list. A small paper with the domain icon, then the title, the meta line with the domain named in words, and the state in words under it.

- **Role, label, state:** One button for the whole row. Label: title, domain, length, difficulty, state. "The Solar System, Science, 8 questions, Medium. New." / "World Capitals, Geography, 8 questions, Easy. In progress, 3 of 8 answered." / "Baking Basics, Food & Cooking, 8 questions, Hard. Completed, 6 of 8 correct." Children are hidden from the reader.
- **Reading order:** 1. The row, one item (button, the label above). Swatch, chevron, tag and bar are hidden; their meaning is in the label.
- **States without colour:** New: the StatusTag strong "New" with a star. In progress, as on every card: the StatusTag outline "In progress", then "3 of 8 answered" and the ProgressBar. Completed: a tick disc and "6 of 8 correct". The domain is named in words in the meta line ("Science · 8 questions · Medium") beside the swatch and its icon.
- **Text scaling:** Every text, the tag and the progress words included, scales as content, uncapped.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): full width, at least 64 pt high; rows 12 pt apart.
- **Haptic and sound:** **selection** on tap; no sound. **selection** beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two.
- **Motion:** Press: scale 0.98 and a 12% veil of card.title over the whole row (**instant**, **snappy**). The next screen pushes with the native stack transition.
- **Reduce Motion:** No scale: the veil alone; the native stack uses the system cross-fade.
- **High contrast:** Every swatch carries a 2 pt border.strong edge, so a deep paper (2.9:1 on the black card in high contrast dark) is bounded by its edge; the icon and the domain in words carry the meaning.
- **Tokens:** card.bg, card.title (and the veil), card.meta, card.border (high contrast only), category.<domain>.fill / .onFill (swatch), border.strong (swatch edge, high contrast), brand / brand.contrast (tick disc), StatusTag and ProgressBar (10.7); radius lg (row), cutPaperS (swatch); size answerMinHeight; type headline, footnote, caption.

#### 10.4 QuizCard M: grid tile

Two to a row at the default text size, one to a row at the largest. Tiles in a row share the height of the tallest.

- **Role, label, state:** One button, labelled as the S card.
- **Reading order:** As S: one item.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): about 173 × 150 pt at 390 pt wide; 12 pt between tiles.
- **Haptic and sound:** **selection**; no sound.
- **Motion:** As S: scale and veil.
- **Reduce Motion:** As S: the veil alone.
- **High contrast:** As S: the swatch carries its 2 pt border.strong edge.
- **Tokens:** As S; the swatch is cutPaperS.

#### 10.5 QuizCard L: feature card

Full width, for a featured or recommended quiz. The paper band carries the domain icon at size; an unfinished quiz shows Continue quiz.

- **Role, label, state:** One button, labelled as the S card; "Continue quiz" is drawn inside it and is not a second control, so the label ends "In progress, 3 of 8 answered. Continue quiz."
- **Reading order:** One item. The band, the tag, the bar and the capsule are hidden.
- **Weight on Today:** Standing alone on its own screen (Explore, a featured slot) Continue quiz is drawn as here, primary. Inside a strip or list on Today the DailyCard owns the one primary, so the capsule there is secondary (button.secondary.bg / .text / .border; drawn once, "on Today"). In high contrast the band carries the 2 pt border.strong edge. One primary on Today: the DailyCard owns it while it has an action that plays (Play today’s quiz, Continue quiz). In the visit in which the player finishes the daily, the completed DailyCard keeps “Share result” as Today’s one primary, and the cards below stay secondary. From the next visit that day the compact countdown card (PROPOSED, map question 7) carries no primary: its one action, “See today’s result”, is the tertiary. Then the first playable card below takes the primary: “Your turn” first, then Continue quiz. DS-04 lays this out.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): the whole card, full width, at least 240 pt high. The Continue quiz capsule is 48 pt high, but the target is the card.
- **Haptic and sound:** **selection**; no sound.
- **Motion:** As S: the whole card scales and takes the veil, the capsule with it.
- **Reduce Motion:** As S: the veil alone.
- **Tokens:** As S, plus button.primary.bg / .text for Continue quiz; type title2 for the title; radius cutPaperS for the band.

#### 10.6 ChallengeCard

Who, the quiz, the state in a StatusTag, and its actions. Only "Your turn" (Play challenge) and in progress (Continue challenge) carry a primary button; Rematch, Challenge back and Start a new challenge are secondary, and "See the comparison" (CHL-01) is the tertiary button. Won and lost differ by words and icon, not by colour alone; a loss is stated as a fact.

- **Role, label, state:** A group (article) read as one item, its tag first: "Your turn. Amira challenged you. World Capitals, Geography. Ends in 2 days." then button "Play challenge". In progress: "In progress. You’re playing Kenji’s challenge. The Solar System, Science. Ends in 20 hr. 3 of 8 answered." then "Continue challenge". The avatar is decorative. Waiting has no control: "Waiting. Waiting for Amira. World Capitals, Geography. You got 6 of 8 correct. Amira has 3 days to play."
- **Reading order:** 1. The card (group: tag, title, quiz, note, as one item). 2. The first button (button, its label: "Play challenge", "Continue challenge", "Rematch", "Challenge back", "Start a new challenge"). 3. On a finished challenge, "See the comparison" (button). Hidden: the avatar and the icons. When the card changes state in place, focus stays on the card and its new tag is announced.
- **Copy:** Expiry after 72 h (CHL-03): "Ends in 2 days", "Ends in 1 day", then hours ("ends in 20 hr", read "20 hours"). Expired: "This challenge ended. It was open for 3 days." "Rematch" (you sent the first challenge) and "Challenge back" (you received it) are one tap each (CHL-05).
- **Weight on Today:** Standing alone on its own screen (Compete, a challenge opened from a link) the card is as drawn: Play challenge and Continue challenge are primary. Inside the "Your turn" strip on Today the DailyCard owns the one primary, so they are secondary there (drawn once: "your turn, on Today"). One primary on Today: the DailyCard owns it while it has an action that plays (Play today’s quiz, Continue quiz). In the visit in which the player finishes the daily, the completed DailyCard keeps “Share result” as Today’s one primary, and the cards below stay secondary. From the next visit that day the compact countdown card (PROPOSED, map question 7) carries no primary: its one action, “See today’s result”, is the tertiary. Then the first playable card below takes the primary: “Your turn” first, then Continue quiz. DS-04 lays this out.
- **Secondary on the card:** The secondary is its surface.sunken fill with a 2 pt solid button.secondary.border (border.strong) edge in every theme; the edge is 3.45:1 or more on every ground (contrast.txt). On Today a card’s one button may be a secondary, because the screen’s primary lives on the DailyCard.
- **In progress:** As on every card: the StatusTag outline "In progress", "3 of 8 answered" and the ProgressBar, then "Ends in 20 hr".
- **Avatar:** Neutral for every opponent: surface.sunken, text.primary initials, a 2 pt border.strong edge, 40 pt (avatarMd). Initials do not scale; the name is in the title beside it. A category colour never sits beside another category’s name.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android). Buttons full width, 48 pt high, 12 pt below the text and 8 pt apart; the tertiary is a 48 pt box, start-aligned. Cards 12 pt apart.
- **Haptic and sound:** **tap** on Play challenge and Continue challenge (primary); **selection** on Rematch, Challenge back, Start a new challenge and See the comparison. No sound. **selection** beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two.
- **Motion:** Press: Button 13.1, scale 0.98 and a 12% veil of the button’s ink (**instant**, **snappy**). A card that changes state cross-fades its content (opacity, **base**); a card leaving "Your turn" fades and the list closes up (opacity and transform, **base**, **gentle**).
- **Reduce Motion:** No scale on press: the veil alone. Changes and removals are fades of at most 150 ms; the list closes up without movement.
- **Tokens:** card.bg, card.title, card.meta, card.border, button.primary.bg / .text, button.secondary.bg / .text / .border, button.tertiary.text, focus.ring, surface.sunken, text.primary and border.strong (avatar), StatusTag (10.7); size avatarMd, buttonM; radius lg, pill; type headline, footnote.

#### 10.7 Shared parts: StatusTag and ProgressBar

Two parts used unchanged on boards 10, 11 and 12. StatusTag says a state in words: strong, positive (always a tick), neutral and outline. ProgressBar is the thin bar, always beside its value in words. In high contrast the track carries a 2 pt border.strong edge, so an unfinished bar reads hollow, never full.

- **Role, label, state:** StatusTag is text, read as part of its parent’s label ("Your turn. Amira challenged you…"); its icon is hidden. ProgressBar is hidden from the screen reader; the words beside it carry the value ("3 of 8 answered"). Neither is focusable on its own.
- **StatusTag:** Type caption at weight 700, scaled as content (uncapped: 43 pt at the largest size); padding 4 vertical, 8 horizontal; radius sm (8). Strong: text.primary fill, text.inverse text. Positive: success.tint fill, success text, a tick. Neutral: surface.sunken fill, text.secondary text. Outline: a 2 pt border.strong edge inside the box, text.primary text. In high contrast, positive and neutral also take the 2 pt border.strong edge. A tag always holds words; the icon grows with them.
- **ProgressBar:** size.progressBar 4 pt high, radius pill, track progress.track, fill progress.fill, full width of its column. High contrast: a 2 pt border.strong edge around the track (8 pt in all). Always under or beside its value in words.
- **Target:** Not controls: no target of their own; the card that holds them is the target.
- **Haptic and sound:** None: neither is tappable.
- **Motion:** A tag that changes cross-fades (opacity, **fast**). The fill grows from the start edge (transform scaleX, **base**).
- **Reduce Motion:** The tag cross-fades; the fill takes its new length at once.
- **Tokens:** text.primary, text.inverse, success.tint, success, surface.sunken, text.secondary, border.strong, progress.track (track), progress.fill (brand); size progressBar; radius sm, pill; space xs, sm; type caption.

### Board 11 CategoryChip and CategoryCard

#### 11.1 CategoryChip: states

A 48 pt pill. Default is the category tint with the domain icon in the category ink; selected is the category fill with a 3 pt brand edge, and a tick disc in place of the icon. A deep paper takes white ink and a bright paper black ink in every theme.

- **Role, label, state:** button with a selected state (aria-pressed; iOS accessibilityTraits button + selected; Android a checkable chip). Label: the domain name. Read: "Science, selected" or "Science". Disabled reads "Arts & Literature, dimmed" and the reason sits in text beside the group. The icon and the tick are decorative.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): 48 high, never narrower than 48. Chips sit 8 apart in both directions. At the largest text size the chip grows and its label wraps, with a hyphen where a word breaks.
- **Selected and focus:** Selected: the category fill, a 3 pt brand border on the chip’s own edge, a tick disc in place of the icon. Focus: 3 pt of the ground showing, then the 3 pt focus.ring, measured against the ground (brand on bg: 17.98:1 light, 16.65:1 dark, 21.00:1 high contrast; contrast.txt). The two never look alike: selected has no offset ring, focus no tick.
- **Haptic and sound:** **selection** on every toggle. No sound.
- **Motion:** Press: scale to 0.98 and a 12% veil of the chip’s text colour (**instant**, snappy spring). Toggle on: the fill and the edge fade in over the tint (opacity, **fast**) and the tick disc scales from 0.6 to 1 (**snappy** spring) as the icon fades out. Toggle off reverses.
- **Reduce Motion:** No scale: the veil alone shows the press. The fill, the edge and the tick cross-fade with the icon over 150 ms.
- **Long labels:** A label wraps between words first ("Arts &" / "Literature"). A soft hyphen is used only inside a single word that is wider than the line, at every text size and in every theme: the app lays the label out without automatic hyphenation, and where one word is wider than the line (measured on layout) it sets that word with its soft hyphens, so it breaks with a hyphen, never mid-word without one.
- **Tokens:** chip.default.bg, chip.default.icon, chip.default.text, chip.selected.bg, chip.selected.text, brand and brand.contrast (selected edge, tick disc), focus.ring, text.secondary and border.strong (disabled). Type: headline. Radius pill; xl once the label wraps. Size targetBranded, targetGap.

#### 11.2 CategoryChip: interests picker and filter row

Onboarding step 3 (ONB-01) is a wrapping multi-select group of all eleven; the counter under it says how many are picked and how many more are needed. Explore and Search filter by category with a single-select row that scrolls sideways (EXP-04: chips, never a dropdown); it starts with "All", which clears the filter.

- **Role, label, state:** Multi-select: a group labelled "Interests. Pick at least 3"; each chip as above. The counter is a polite live region: "2 picked. Pick 1 more.", then "4 picked". Single-select: a group labelled "Filter by category"; "All" (selected when nothing is filtered) then the eleven domains. Picking a chip selects it and clears the one before; picking "All" clears the filter. The result count is shown and announced in the singular and the plural: "Science. 4 quizzes", "History. 1 quiz".
- **Reading order:** 1. The heading "Pick at least 3" (picker) or the result line (filter). 2. The group, then each chip in order (button, its name, selected or not); in the filter row "All" comes first. 3. The counter (picker; live region, polite). Focus stays on the chip that was toggled; the picked chip in the filter row scrolls into view, fully visible, with the 16 pt gutter before it.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): 48 pt chips, 8 apart. The filter row has the 16 pt gutter at its start and runs to the screen edge, so a cut chip shows there is more. At the largest text size one chip fits; "All" scrolls off the start when a domain is picked.
- **Haptic and sound:** **selection** per toggle, "All" included. No sound.
- **Motion:** As the chip. The row scrolls the picked chip into view (the platform’s scroll, **base**). The counter text changes without motion.
- **Reduce Motion:** As the chip; the row jumps to the picked chip without an animated scroll.
- **Tokens:** As the chip; "All": surface.sunken and text.primary, selected brand and brand.contrast. Heading title2, intro body in text.secondary, counter footnote semibold.

#### 11.3 CategoryCard: states

A cut-paper card (radius cutPaperM) in the category fill with onFill ink: the domain icon large, the label (title3) and the quiz count. Two to a row at the default text size, one to a row at the largest. Selected, used where the grid edits interests, adds a 3 pt brand border on the card’s own edge and a tick disc in the corner; focus is the only ring.

- **Role, label, state:** button, read as one item: "Science, 24 quizzes" ("Words & Language, 1 quiz"; with progress "Geography, 24 quizzes, 12 of 24 played"). Where the grid picks interests it has a selected state: "Sports, 17 quizzes, selected". Icon, tick and progress bar are decorative; the words carry them.
- **Reading order:** 1. Each card is one item (button: name, count, progress, selected). Hidden: the icon, the tick disc, the bar. In a grid, cards read row by row, start to end.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): the whole card, at least 148 pt high and half the content width less the gap (165.5 pt on a 375 pt phone, 173 pt on a 390 pt phone). Cards are 12 pt (md) apart; the focus ring, 6 pt off the card, keeps 6 pt clear of the next.
- **Selected and focus:** Selected: a 3 pt brand border on the card’s own edge plus a brand tick disc with an onFill edge. Focus: the ring is drawn on the ground, with 3 pt of ground showing between the card and the 3 pt focus.ring, so it is measured against the ground: brand on bg 17.98:1 light, 16.65:1 dark, 21.00:1 in both high-contrast themes (contrast.txt). Focused and selected shows both.
- **High contrast:** Every paper carries a 2 pt border.strong edge, so a deep paper on black is bounded by its edge.
- **With progress:** The shared ProgressBar (10.7), unchanged, on a card.bg plate (radius cutPaperS) under "12 of 24 played", so progress.track and progress.fill keep their contrast on every paper. In high contrast the track carries its 2 pt border.strong edge and the plate a 2 pt border edge.
- **Long labels:** A label wraps between words first ("Arts &" / "Literature"). A soft hyphen is used only inside a single word that is wider than the line, at every text size and in every theme: the app lays the label out without automatic hyphenation, and where one word is wider than the line (measured on layout) it sets that word with its soft hyphens, so it breaks with a hyphen, never mid-word without one. Drawn: "Entertainment" at a 375 pt phone’s card width breaks "Entertain-" / "ment" in every theme, high contrast included.
- **Haptic and sound:** **selection** when it toggles and when it opens a domain. No sound. **selection** beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two.
- **Motion:** Press: scale to 0.98 and a veil of the ink colour at 12% (**instant**, snappy spring). Select: the edge fades in (opacity, **fast**) and the tick disc scales from 0.6 to 1 (**snappy** spring).
- **Reduce Motion:** No scale: the veil alone shows the press. The edge and the tick fade in over 150 ms.
- **Tokens:** category.<domain>.fill, category.<domain>.onFill, brand and brand.contrast (edge, tick disc), focus.ring, card.bg and card.title (progress plate), progress.track, progress.fill, border.strong. Type: title3, footnote. Radius: cutPaperM (21 17 23 15) for the card, cutPaperS for the plate. No shadow: cards lie flat.

#### 11.4 CategoryCard: all eleven (Explore, EXP-01)

The whole palette together in each theme: deep papers (Science, Math & Logic, History, Geography, Arts & Literature) with white ink, bright papers (Technology, Food & Cooking, Words & Language, Nature & Animals, Sports, Entertainment) with black ink. The greyscale panel shows the icon and the label are what tell them apart.

- **Role, label, state:** A list, "Browse by category", of 11 items; each card as above.
- **Reading order:** 1. The heading "Browse by category". 2. The list, 11 items, row by row.
- **Target:** As the card: at least 48 × 48 (pt on iPhone, dp on Android).
- **Haptic and sound:** **selection** on open, as the card. No sound.
- **Motion:** Opening a domain is the native push transition.
- **Reduce Motion:** The platform’s own reduced transition.
- **Tokens:** As the card.

### Board 12 StreakFlame, XPBar, LevelBadge, DailyGoalRing and BadgeTile

#### 12.1 StreakFlame

The flame icon with the day count beside it. Lit today is a solid flame; every other state is an outline. At risk and frozen add a mark (a clock, a snowflake) and say what is true in words at every size: on the card in a line of text, inline in the Today header with a StatusTag (“At risk” outline, “Frozen” neutral) beside the count. The flame colour sits close to the Wrong colour for some colour-blind players, so it is only ever an icon beside a number: never a field, never a text colour.

- **Role, label, state:** Inline: one image, label “Streak: 12 days. Played today.” (or “Not played yet today.”, “Play today to keep it.”, “Streak freeze used.”). Card: a group read as one item with the same words. Milestone: “Streak milestone: 7 days. A week in a row. You earned a streak freeze.” Not a control on its own; the Today header opens the streak sheet (V1, STK-07).
- **Reading order:** 1. The streak, read as one item (image inline, group on the card): count and status in one label. The flame, the mark and the tag are hidden inside it, so “At risk” is not read twice.
- **Inline at risk and frozen:** The corner mark alone (10 pt) was too small to carry the state, so the inline size adds a word: a StatusTag (board 10; caption 700, scaled as content, uncapped) beside the count. At the largest size the tag wraps under the count.
- **Sizes:** Inline 24 pt (Today header), card 40, hero 64 (milestone). The icon grows 1.6× at the largest text size; the count and the tag are content and grow with the text, uncapped.
- **Copy:** Singular and plural: “1 day”, “12 days”; formatted with Intl plural rules (L10N-09). No blame and no false urgency (design standards 4.2): at risk says what to do, not what will be lost.
- **Haptic and sound:** none of its own at a reward; CelebrationLayer plays them (14.4). A milestone (3, 7, 14, 30, 50, 100, 365 days, STK-06) is the streak step of RES-01; the layer plays the **streak** sound as the reward appears in it (14.4); the **milestone** haptic fires once per results sequence, with the first level up, streak milestone or badge (spec §12.6); a perfect score alone has none. Lighting today’s flame: none.
- **Motion:** Lit today: the flame swaps from outline to solid and scales 0.8 to 1 (transform, **bouncy**). The flame lights while the play screen covers Today, so this plays when Today is next seen; it is built with the milestone motion in FE-12, not in FE-02c (FE-25, 2026-12-19). Milestone: the disc and flame scale in from 0.6 (transform, **bouncy**) inside the **celebrate** window; marks and tags fade in (opacity, **fast**).
- **Reduce Motion:** Swaps and the milestone fade in over 150 ms; nothing scales. No particles.
- **Tokens:** streak.lit, streak.inactive, streak.frozen, streak.tint, text.primary (clock mark), bg (mark ring), card.bg, card.title, card.meta; StatusTag: border.strong and text.primary (outline), surface.sunken and text.secondary (neutral). Count: Figtree 800, tabular. Space: xs 4 between count and status.

#### 12.2 XPBar

A 12 pt pill (size.xpBar) with the level above it on the left and the XP inside this level on the right. The bar spans the level being earned, from this level’s start to the next level’s start, so a session’s gain shows at every level. The gold fill is a bright paper, so it always carries its 1.5 px ink edge on the pale track.

- **Range (XP-02):** Going from level L to L + 1 costs 20 × L XP, so level L starts at 20 × L × (L − 1) ÷ 2 XP in total. The bar runs from 0 to 20 × L: level 4 from 120 to 200 (80 wide), level 5 from 200 to 300 (100), level 10 from 900 to 1,100 (200). The words are the XP earned inside that range, “12 of 100 XP to level 6”. XP-02 and XP-03 do not ask for the cumulative total, so the bar does not show it (a player with 212 XP in total reads “12 of 100”).
- **Role, label, state:** progressbar. Label: “Level 4. 40 of 80 XP to level 5.” Value 40, range 0 to 80. Filling adds “Plus 30 XP.” Level-up: “Level 5. New level.”, announced once.
- **Reading order:** 1. The bar, read as one item: level, value and gain in one label. The title, the gain chip, the count and the LevelBadge are hidden inside it.
- **Target:** Not a control. Full width of its card.
- **Track:** xpbar.track. In light and dark the empty track is faint by design (a new player’s 0 XP shows the track alone); the value is in words above it, “0 of 20 XP to level 2”. In high contrast the track is the pale or deep neutral every fill clears at 8:1 or more, with a 2 px border.strong edge.
- **Haptic and sound:** none of its own at a reward; CelebrationLayer plays them (14.4). A level up (XP-02) is the XP step of RES-01; the layer plays **levelUp** as the reward appears in it (14.4), paired with the new LevelBadge and the words “Level 5”. Filling: none.
- **Motion:** Filling: the fill scales on x about its leading edge from the old value to the new (transform, **slow**); “+30 XP” fades and rises 4 pt (opacity and transform, **base**). Level-up: the bar fills, holds, the LevelBadge scales in (transform, **bouncy**) with the “New level” tag (opacity, **fast**), then the bar resets to the next level’s range behind a fade (**base**), all inside **celebrate**.
- **Reduce Motion:** The fill jumps to its new value with a 150 ms fade; the badge fades in. No scale.
- **Tokens:** xpbar.track, xpbar.fill, xpbar.edge, xp.fill and xp.onFill (the gain chip), text.secondary, card.bg, border.strong (high-contrast track edge); StatusTag strong: text.primary, text.inverse. Height: size.xpBar (12). Label: headline; count: footnote 600, tabular, content (uncapped).

#### 12.3 LevelBadge

The level as a solid ink shape: a slightly uneven cut-paper hexagon, so it never reads as the goal ring or an avatar. It widens for three digits; levels have no top (XP-02).

- **Role, label, state:** Image, label “Level 12”. Beside its own words (“Level 12”) it is hidden so the level is read once. States: idle, and level-up (drawn in the XPBar matrix).
- **Sizes:** 24, 32 and 48 pt; 38, 51 and 77 at the largest text size.
- **Capped number (rule 1.3):** The number is chrome, capped at 1.6×. The same value is readable uncapped beside it: the badge always sits next to the words “Level 12” (profile row, XPBar), which scale as content; its screen-reader label; and on iPhone the large content viewer on a long press where the badge stands alone.
- **Haptic and sound:** None of its own at a reward; CelebrationLayer plays them (14.4).
- **Motion:** Level-up: scales from 0.6 to 1 (transform, **bouncy**).
- **Reduce Motion:** Fades in over 150 ms.
- **Tokens:** level.bg, level.text; high contrast adds a 2 px border edge. Number: Figtree 800, tabular.

#### 12.4 DailyGoalRing

The Today module for XP-03. The ring holds the XP earned today as a number; the line beside it says “20 of 50 XP”, uncapped, then what is left. When the goal is met the ring closes, a tick takes the centre and the words say “Goal met”. The whole module is a button that opens the goal picker (Casual 20, Regular 50, Serious 100 XP). PROPOSED · map question 9

- **Role, label, state:** button. Label: “Daily goal. 20 of 50 XP.”; complete: “Daily goal. Goal met · 62 XP today. Goal: 50 XP.”, the words on the screen; never “62 of 50 XP”. Hint: “Changes your daily goal.” Opening the goal picker from here rests on experience-map question 9 (Casual by default; changed from the goal ring and in Settings, Play): proposed until the PM settles it.
- **Reading order:** 1. The module, read as one button: title, value and state in one label, then the hint. The ring, its number, the lines and the chevron are hidden inside it. When the value changes on return to Today, focus stays where it was; the new label is read when the button is next focused.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): the full width of the content and at least 120 pt tall. The ring is 88 pt (141 at the largest size) with an 8 pt stroke.
- **Capped number (rule 1.3):** The number inside the ring is chrome, capped at 1.6×. The same value is readable uncapped in the line beside it (“20 of 50 XP”, callout 600, content), in the screen-reader label, and on iPhone in the large content viewer on a long press.
- **Track:** goalring.track. In light and dark the empty track is faint by design (0% shows the track alone); the value is in words beside it, “0 of 50 XP”. In high contrast the track is the pale or deep neutral every fill clears at 8:1 or more, with a 2 px border.strong edge on both sides of the stroke.
- **Haptic and sound:** **selection** on tap (it is not a primary button). `selection` beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two. Meeting the goal: none; it is not a reward the spec names, so no celebration (design standards 3.4).
- **Pressed:** Scale 0.98 (**instant**, **snappy**) and a 12% veil of text.primary over the whole module (drawn). Reduce Motion: the veil alone.
- **Motion:** A new value cross-fades: when Today appears after a session the ring, its number and the lines fade from the old value to the new (opacity, **fast**); the arc never grows (only the TimerRing animates a stroke, ADR 0035). Complete: the tick fades in (opacity, **fast**).
- **Reduce Motion:** The same cross-fade (opacity only).
- **Tokens:** goalring.track, goalring.progress, text.primary, text.secondary, card.bg, border.strong (high-contrast track edge). Centre: title2 800, chrome. Value line: callout 600, tabular. Space: xs 4 between the lines.

#### 12.5 BadgeTile

A 104 pt square tile with the badge name under it. Unlocked: a disc of the category paper with its icon. Locked: the sunken tile with a lock, and how to earn it in words; in progress adds the count in words beside a thin progress bar. New adds the strong StatusTag “New” above the name. At the largest text size the grid becomes one column so names, counts and hints have the width.

- **Role, label, state:** button, opening the badge sheet. Label: “Lab regular. Unlocked.”, “Globetrotter. New.”, “Perfect day. Locked. Get every answer right in the Daily.”, “Bookworm. Locked, 6 of 10. Answer 10 Arts & Literature questions.”
- **Reading order:** 1. The tile, read as one button: name, state, count and how to earn it in one label. The disc, the lock, the tag, the bar and the lines are hidden inside it. In a grid, tiles are read row by row, leading to trailing.
- **Target:** At least 48 × 48 (pt on iPhone, dp on Android): the tile and its text, 104 pt wide and at least 128 tall; 12 pt between columns.
- **Text scaling:** “New” and “6 of 10” are state and count: they scale as content, uncapped, in the text column under the tile (the count used to sit capped inside the tile). The thin bar is size.progressBar 4 pt, radius pill, progress.track and progress.fill, always beside its count in words; high contrast adds a 2 px border.strong edge.
- **Haptic and sound:** **selection** on tap. `selection` beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two. Earning a badge: none of its own at a reward; CelebrationLayer plays them (14.4): the badge takes the **celebrate** sound as it appears in the layer, and the **milestone** haptic fires once per results sequence, with the first level up, streak milestone or badge (spec §12.6); a perfect score alone has none.
- **Pressed:** The whole button scales to 0.98 (**instant**, **snappy**) and a 12% veil of text.primary covers the tile, its visible surface (drawn). Reduce Motion: the veil alone.
- **Motion:** Earned: the disc scales from 0.6 to 1 (transform, **bouncy**) and the “New” tag fades in (opacity, **fast**). “New” clears the first time the badge sheet is opened.
- **Reduce Motion:** Fades in over 150 ms.
- **Tokens:** card.bg, badge.locked.bg, badge.locked.mark, category.<domain>.fill and .onFill (the disc), streak.tint and streak.lit (streak badges), StatusTag strong (text.primary, text.inverse), progress.track, progress.fill, border.strong, text.primary, text.secondary. Radius lg; space xs 4 in the text column.

### Board 13 Button, Avatar, Toast, OfflineBanner, Skeleton, EmptyState and ErrorState

#### 13.1 Button: variants and states

Primary is the ink capsule; secondary a sunken capsule with a 2 pt border.strong edge; tertiary an underlined label in a 48 pt box; destructive the error fill. Pressed sinks the button (scale and a 12% veil of its ink). Loading swaps the label for a spinner as tall as the label’s line, without changing the width. Disabled uses its own colours and a dashed edge, and the screen says why in text beside it.

- **Role, label, state:** button. Label: the visible words ("Play quiz"). States: disabled ("Play quiz, dimmed"); busy while loading ("Play quiz, busy"; a Save button reads "Saving, busy"), when it also ignores taps. Focus stays on the button while it loads.
- **Reading order:** 1. The button: role button, its label, its state ("Play quiz, button, dimmed"). 2. The reason under a disabled button ("Pick 1 more to start.") is attached as the button’s hint, so it is read with it and is not a second stop.
- **Target:** at least 48 × 48 (pt on iPhone, dp on Android). L 56, M 48 pt high; tertiary keeps the 48 pt box with no fill. 8 pt between buttons.
- **Haptic and sound:** Primary: **tap**. Secondary, tertiary, destructive and icon-only: **selection**. `selection` beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two. Sound **tap** only where Settings turns sounds on, paired with the press of a primary.
- **Motion:** Press (every tappable, the capsule buttons inside cards included): scale to 0.98 plus a 12% veil of the button’s own ink over the whole surface (**instant**, **snappy** spring). Loading: the label fades out and the spinner in (**fast**); Spinner: one turn per 1000 ms, linear, repeated while loading (**motion.spin**; rotation, a transform). The spinner’s size is the label’s line height (22 pt at default, 69 pt at the largest size).
- **Reduce Motion:** No scale on press; the veil alone shows it. Spinner (**motion.spin**): no turn; the mark stands still and its opacity goes from 1 to 0.6 and back once per 1000 ms.
- **Tertiary:** One definition for every text button ("Skip for now", "Read more", "Show less", "Report a problem", "Challenge a friend", the toast’s Undo): label in button.tertiary.text, headline at weight 700, underlined 2 pt at 4 pt offset, in a 48 pt box, an optional leading icon. Centred by default; start-aligned inside a card or a list (13.2). States: idle, pressed, focused, disabled, loading.
- **Secondary:** The sunken capsule (surface.sunken) carries a 2 pt solid button.secondary.border edge (border.strong) in every theme; disabled keeps its dashed edge, so the two differ. The edge measures 3.45:1 or more on every ground (docs/design/checks/contrast.txt, the button.secondary.border lines). A secondary may be a card’s only button where the screen’s primary lives on another card.
- **Tokens:** button.primary.bg/text, button.secondary.bg/text/border, button.tertiary.text, button.destructive.bg/text, button.disabled.bg/text, border.strong (disabled edge), focus.ring (3 pt, 3 pt outside). Type headline (tertiary at 700). Radius pill (xl at the largest text size, so a wrapped label is not an oval). Sizes buttonL, buttonM, buttonS, targetBranded.

#### 13.2 Button: sizes, icons and long labels

Three heights from tokens.size. S is for dense rows only and keeps a 48 pt hit area through hit slop. An icon-only button always carries a label. A tertiary inside a card or list sits on the start edge with a leading icon. The German label shows a button wraps to two lines rather than cut its words. One primary per screen: the second action is secondary.

- **Role, label, state:** button. Icon only: the label is the action, "Share result", "Report question". A leading icon is decorative; the words are the label.
- **Reading order:** 1. Each button is one stop: role, label, state. 2. A disabled button’s reason is its hint, read with it. 3. In a card, the tertiaries are read in the order drawn, after the card’s content.
- **Target:** at least 48 × 48 (pt on iPhone, dp on Android). L 56, M 48, S 36 pt high. S is drawn 36 pt high and is marked exempt on this board because hitSlop adds 6 pt above and below to reach 48 (the dashed box). Icon only: 48 × 48. Tertiary: a 48 pt box. 8 pt between neighbours.
- **Haptic and sound:** Primary: **tap**. Secondary, tertiary and icon-only: **selection** (proposed, as 13.1).
- **Motion:** As 13.1: scale 0.98 plus the 12% veil on press, drawn on the icon-only and tertiary pressed states. Loading: the label fades out (**fast**). Spinner: one turn per 1000 ms, linear, repeated while loading (**motion.spin**; rotation, a transform).
- **Reduce Motion:** As 13.1: the veil alone. Spinner (**motion.spin**): no turn; the mark stands still and its opacity goes from 1 to 0.6 and back once per 1000 ms.
- **Leading icons:** At accessibility sizes a button loses its leading icon (13.2, every variant, the card capsules of board 10 included): the words carry it, and the label gets the width.
- **Copy:** Counts show both forms: "Pick 1 more to start.", "Pick 2 more to start." (Intl.PluralRules).
- **Tokens:** size.buttonL, size.buttonM, size.buttonS, size.targetBranded, size.targetGap; button.* as above; card.bg for the card.

#### 13.3 Avatar

A circle at Xl 96, Lg 64, Md 40 and Sm 32 pt: a photo (a flat cut-paper stand-in here), the initials of the person’s name on a neutral disc (surface.sunken, text.primary, a 2 pt border.strong edge), or the person icon when there is neither. The LevelBadge stand-in sits on the corner at Xl and Lg. The cosmetic frame is V1 and is not drawn.

- **Role, label, state:** image. Label: the person’s name, "Maya Okafor". Beside a visible name it is hidden, so the name is not read twice. The LevelBadge reads "Level 12" as part of the profile header, not inside the avatar.
- **Reading order:** 1. In a row the avatar is hidden; the row is one item: "Maya Okafor, Level 12, 1 day in a row". 2. Alone, it is one image with the name.
- **Target:** Not a control by itself. Where it opens a profile, the row or a 48 × 48 area around it is the target (pt on iPhone, dp on Android).
- **Haptic and sound:** None of its own; where the row opens a profile, the row fires **selection**.
- **Motion:** None. A photo that loads late fades in over the initials (opacity, **fast**).
- **Reduce Motion:** The same fade, 150 ms.
- **Text scaling:** Avatar and initials do not scale with text: initials are display (Xl), title2 (Lg), callout (Md) and footnote (Sm) at weight 800, fixed. The name is read from the label. The LevelBadge number is capped chrome (1.6×); the same level is readable uncapped in the text beside it ("Level 12"), in the screen-reader value, and on iPhone in the large content viewer on a long press. Badge sizes are board 12’s LevelBadge: 32 on Xl, 24 on Lg.
- **Tokens:** size.avatarXl, avatarLg, avatarMd, avatarSm; type display, title2, callout, footnote; surface.sunken, text.primary and a 2 pt border.strong edge (initials: neutral, so a category colour never sits beside a name it does not belong to), surface.sunken and text.secondary (no name: the person glyph), level.bg, level.text, bg (badge cut-out).

#### 13.4 Toast

An ink bar. On a tab screen it sits 8 above the tab bar. On a screen with a pinned primary action and no tab bar (the session, review, results) it sits at the top, 8 under the header, so two ink bars never stack and the thumb zone stays clear. An icon and one line. It confirms; it never carries the only news of something that matters, and its action always also lives somewhere lasting.

- **Role, label, state:** status, announced politely: "Link copied". With an action: "Reminder set for 8:00 AM. Undo, button". The icon is decorative.
- **Reading order:** 1. The message (status; icon hidden). 2. Undo, button. 3. Dismiss, button (only while it stays). Focus does not jump to the toast; after Undo or Dismiss it returns to the control that raised the toast.
- **Target:** Undo and Dismiss: at least 48 × 48 (pt on iPhone, dp on Android), 8 apart, inside the bar. The bar never covers the tab bar, the header or the pinned action.
- **Haptic and sound:** None on show; **selection** on Undo and Dismiss (tertiary on ink). `selection` beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two. No sound.
- **Top toast:** On a screen with a pinned action the toast overlays the content; it does not push it, so nothing moves when it comes and goes, and the content under it stays scrollable. At the largest size it is at most three lines: toast strings are written to fit ("Answer reported", two lines at the largest size), never cut with an ellipsis.
- **Timing:** Error: never leaves by itself; it stays until dismissed or until Try again succeeds (then the success toast replaces it). Plain: leaves after 4 s. With an action: 4 s, paused while a finger rests on it or focus is in it; while a screen reader is on, or the text size is an accessibility size, it stays until dismissed (Dismiss, swipe down, or the screen reader’s escape gesture) or the screen changes.
- **Lasting place:** Every toast action also lives on a screen: the reminder’s Undo, and the error’s Try again, are Settings, Reminder (its time and its off switch); the error says so in its words. An action with no lasting place does not go in a toast.
- **Motion:** Enters: rises 16 pt and fades in (transform and opacity, **base**, **gentle** spring). Leaves: fades out (**fast**). Undo pressed: scale 0.98 and a 12% veil of toast.text.
- **Reduce Motion:** Fades in and out over 150 ms; no rise. Undo pressed: the veil alone.
- **Text scaling:** Message and actions scale as content. The tab labels under it are native bar labels, capped at 1.6×; the same names are the tabs’ screen-reader labels and, on iPhone, show in the large content viewer on a long press.
- **Tokens:** toast.bg, toast.text (also its focus ring on the ink bar, 3 pt, 3 pt outside). Type callout 500, actions headline 700 underlined (the tertiary button on ink). Radius lg. The one float shadow in light.

#### 13.5 OfflineBanner

A sunken strip under the header that pushes the content down instead of covering it. The player can keep playing: today’s quizzes are already on the device (OFF-01). It cannot be dismissed while offline. At accessibility sizes it holds one word, "Offline" (91 pt, under 15% of an 844 pt screen); the daily card follows with its action directly under its title, and the sentence comes only after the card, as an ordinary paragraph that scrolls. "Play today’s quiz" then spans 391 to 614 pt from the top of the panel (light; 397 to 624 in high contrast), inside an 844 pt screen. The "back online" confirmation is a toast that waits for the outbox to empty.

- **Role, label, state:** status, focusable (one stop, not a control). Label: "Offline. Your answers are saved on this device." Announced once, politely, when it appears.
- **Reading order:** 1. The banner, one item: "Offline. Your answers are saved on this device." 2. The content (the daily card). 3. At accessibility sizes the paragraph after the card is hidden from the screen reader (the banner already says it). When the connection returns the banner leaves and focus, if it was on it, moves to the screen title.
- **Target:** None: it is not a control and covers none (OFF-06). It is a focus stop for the screen reader and keyboard only.
- **Haptic and sound:** None: it is not tappable.
- **Back online:** When the connection returns the banner leaves at once. Pending marks stay on the cards until the outbox is empty; then the toast "Back online. Your results are synced." shows once (4 s). If the outbox was already empty, the toast still shows.
- **Motion:** Appears: the strip grows in height and fades in (transform scaleY of a clipping layer and opacity, **base**). Leaves the same way.
- **Reduce Motion:** The strip fades in and out over 150 ms and the content moves without animation.
- **Daily card:** Board 10.1’s DailyCard, copied: a category-fill cut paper, no shadow, its strings, and at the largest size its order (title, action, subject line, meta, art) with no leading icons in buttons.
- **Copy:** Every count in both forms (the last state): "1 question" / "8 questions", "about 1 minute" / "about 2 minutes", "Science and 1 more subject" / "Science and 4 more subjects", "1 day in a row" / "12 days in a row".
- **Tokens:** banner.offline.bg, banner.offline.text, focus.ring. Type callout (600 for "Offline"), body for the paragraph. Radius md. Content: category.science.fill/onFill, radius.cutPaper, title1, display; toast.* for the confirmation.

#### 13.6 Pending sync and the held rank (RES-05, DLY-06)

A finished quiz waits in the outbox until it reaches the server (OFF-03). A small mark says so, on the results and on today’s card, and never blocks anything. The percentile needs the server: until it arrives its row keeps its height and says so in words, never a spinner without end and never "0%". After three failed sends the mark says so and offers Try now; the outbox keeps retrying on its own.

- **Role, label, state:** Text. "Score, 6 of 8 correct, Waiting to sync". "Your rank today, Your rank shows when this result syncs." When it arrives the row is announced politely: "Your rank today, better than 72% of players today". Could not sync: "Couldn’t sync yet. We’ll keep trying." then "Try now, button"; while sending, "Try now, busy".
- **Reading order:** 1. Score row, one item: label, value, sync mark. 2. Try now, button (when shown). 3. Rank row, one item. When the result syncs, focus stays where it was; if it was on Try now it moves to the score row.
- **Target:** Try now: at least 48 × 48 (pt on iPhone, dp on Android). The rows are not controls.
- **Haptic and sound:** **selection** on Try now. `selection` beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two. Otherwise none.
- **Motion:** When synced, the mark fades out and the rank fades in (opacity, **fast**); the row does not change height. Try now, sending: Spinner: one turn per 1000 ms, linear, repeated while loading (**motion.spin**; rotation, a transform).
- **Reduce Motion:** The same fades, 150 ms. Spinner (**motion.spin**): no turn; the mark stands still and its opacity goes from 1 to 0.6 and back once per 1000 ms.
- **Tokens:** text.secondary (mark and held text), text.primary (could-not-sync mark), card.bg, border, title3 and callout, footnote 600, button.tertiary.text. The cloudUp and alert icons plus the words, so it reads without colour.

#### 13.7 Skeleton

Blocks in skeleton.bg in the shape of what is coming: a card, list rows, lines of text as tall as the text they stand for, so the page does not jump when it lands (EXP-05). In high contrast every block has a 2 px border.strong edge. After 3 s a line of text under the first block says "Loading…"; after 6 s it says what to do; at 10 s (the request timeout) the skeleton hands over to ErrorState.

- **Role, label, state:** The container is a progress indicator labelled "Loading", busy; the blocks are hidden from the screen reader. The visible line is the same words. When slow, the label becomes "Still loading" and "Still loading. Check your connection." is announced politely, once. When content lands, focus stays where it was.
- **Reading order:** 1. "Loading, busy" (progress indicator, one item). 2. When slow: the message, then "Try again, button". 3. At the hand-over, focus moves to the ErrorState title.
- **Target:** Try again: at least 48 × 48 (pt on iPhone, dp on Android). The blocks are not controls.
- **Haptic and sound:** **selection** on the tertiary Try again (proposed, as 13.1); **tap** on ErrorState’s primary Try again. Otherwise none.
- **Motion:** An opacity pulse of the block fills from 0.6 to 1 and back, **slow** each way, while loading. The high-contrast edge and the text line stay solid. It is one of the few things that loops (design standards §3.6). Content replaces it with a cross-fade (**fast**).
- **Reduce Motion:** Static blocks at full opacity; the text appears without a fade; content fades in over 150 ms.
- **Tokens:** skeleton.bg, border.strong (high-contrast edge), card.bg, text.primary, button.tertiary.text. Radius sm (lines), md (picture), pill (button, avatar). Line heights from the type scale, so they grow at the largest text size.
- **Dark:** In dark the skeleton is faint by design (skeleton.bg is 1.05:1 on bg, 1.20:1 on a card); its text line carries the state.

#### 13.8 EmptyState

The mascot, a title, one line and one action that fills the gap. Plain and warm; nothing implies the player did something wrong.

- **Role, label, state:** The title is a heading; the mascot is decorative.
- **Reading order:** 1. Title, heading: "No challenges yet". 2. The line: "Challenge a friend to today’s quiz." 3. The action: "Challenge a friend, button".
- **Target:** at least 48 × 48 (pt on iPhone, dp on Android). The action is an L or M button, full width, in the lower half of the screen.
- **Haptic and sound:** **tap** on the one action, always a primary ("Challenge a friend", "Clear search"); a secondary never stands alone.
- **Motion:** Fades in with the screen (opacity, **base**). The mascot is a static image at MVP.
- **Reduce Motion:** Fades in over 150 ms.
- **Tokens:** brand and brand.contrast (mascot), text.primary, text.secondary, button.*. Type title3, body.

#### 13.9 ErrorState

The sad mascot, what happened in plain words, and one thing to do. In the session (proposed for experience map question 10, waiting on the PM) it also offers Close: Try again returns to loading, Close goes back to where the session was opened.

- **Role, label, state:** The title is a heading and is announced when the state appears: "We couldn’t load today’s quiz. Check your connection and try again." While retrying, "Try again, busy".
- **Reading order:** 1. Title, heading (focus moves here when the state appears). 2. The line. 3. "Try again, button". 4. In the session: "Close, button".
- **Target:** at least 48 × 48 (pt on iPhone, dp on Android). L buttons, full width, 8 pt apart.
- **Haptic and sound:** **tap** on Try again; **selection** on Close. `selection` beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two. No error haptic: nothing the player did went wrong.
- **Motion:** Fades in (opacity, **base**). Retrying uses the button’s loading state. Spinner: one turn per 1000 ms, linear, repeated while loading (**motion.spin**; rotation, a transform).
- **Reduce Motion:** Fades in over 150 ms. Spinner (**motion.spin**): no turn; the mark stands still and its opacity goes from 1 to 0.6 and back once per 1000 ms.
- **Tokens:** As EmptyState; border.strong for the "PROPOSED · map question 10" tag (board furniture for the PM, not shipped).

### Board 14 ExplanationPanel, ResultSummary, ShareCard and CelebrationLayer

#### 14.1 ExplanationPanel

After the reveal this card replaces the four answers (§9.2), with Next question pinned under it. In **explaining** the explanation, the sources and the report option are always on screen (§10.2). “Collapsed” clamps only the explanation’s text to two lines, with Read more; the sources and Report a problem stay visible. The panel opens collapsed at the default sizes when the text runs past two lines, and expanded at accessibility sizes, where it has no Read more.

- **Role, label, state:** The result line is a heading whose label is the result and the answer: “Incorrect. The answer is Jupiter.” Read more is a button, “Read more”, **collapsed** (aria-expanded false); after it, “Show less”, **expanded**. Each source is a link, its label the source name, opening in the in-app browser. “Report a problem” is a button that opens the report form sheet. The result icons are decorative; the word carries the result (A11Y-05).
- **Announcement:** The result is said once. On reveal, focus moves to the result heading and its label is read: “Incorrect. The answer is Jupiter.” There is no separate live announcement of the result from this panel.
- **Reading order:** 1. Heading, “Incorrect. The answer is Jupiter.” (icon hidden; word and answer line are one item; focus lands here on reveal). 2. Explanation text (the whole text is read, even when clamped: the clamp is visual only). 3. Button, “Read more”, collapsed (absent at accessibility sizes). 4. Text, “Sources”. 5. Link, “NASA Science: Jupiter facts”. 6. Link, “Encyclopaedia Britannica: Jupiter, rotation and shape” (and a third source when there is one). 7. Button, “Report a problem”. 8. Button, “Next question” (“See results” on the last question). After Read more, focus stays on the same button, now “Show less”, expanded; the added text is not announced.
- **Clamp:** Collapsed clamps the explanation to two lines on purpose (data-clamp). The clamp counts text lines only and never cuts a rich block (QT-04, §11.3: math, code, image, quote, list, drawn as on board 8.5): if the first two lines would end inside a block, collapsed ends before it (drawn with a math block). At accessibility sizes it opens expanded: two lines there would hold three words. If the text fits in two lines and holds no block, there is no Read more.
- **Target:** Read more, Show less and Report a problem: the tertiary button of decision 11 (board 13.1), a 48 pt box, at least 48 × 48 (pt on iPhone, dp on Android). Source rows: full width, at least 48 × 48 (pt on iPhone, dp on Android), 8 pt apart (no hairline between them). Next question and See results: full width, 56 pt, an ink capsule. At least 8 pt between all targets.
- **Haptic and sound:** **correct** or **wrong** fire on the reveal (AnswerButton), not again here. **tap** on Next question and See results. **selection** on Read more, Show less, each source and Report a problem. **selection** beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two.
- **Pressed:** Every tappable here: scale 0.98 (**instant**, **snappy**) plus a 12% veil of its own ink over the whole surface. The source row’s pressed and focused states are drawn; the tertiary button’s are on 13.1.
- **Motion:** Reveal: the panel fades in and rises 8 pt (opacity and transform, **base**, gentle spring). Read more: the added text fades in (opacity, **fast**). The card’s height changes at once, in one frame: no animated height (standards 3.2).
- **Reduce Motion:** The panel fades in over 150 ms and does not move. Read more swaps the text at once. Pressed: the veil alone, no scale.
- **Text scaling:** All text here is content and scales uncapped. The result icon and the source rows’ link glyph grow with it (a source row is a row, not a button). Buttons follow 13.2: at accessibility sizes Read more, Report a problem and Next question drop their leading icon and show the label alone. Long words carry soft hyphens where the platform dictionary has no break (“Encyclo-paedia”, “Bri-tannica”, so no line starts with a colon), and each source title carries its own language. Units keep a no-break space (“12.6 km”, “9 h”). The result word wraps beside its icon, never under it. At the largest size every capsule button takes radius xl instead of pill, as 13.1 and 13.2 draw it, so a wrapped label is a rounded rectangle, not an oval.
- **Rich blocks:** Blocks render as on board 8.5. A math block is an image read by its spoken form (“v equals 2 pi r, over T”); it scales with the text size. Each block is its own item in the reading order, between the paragraphs around it.
- **Placement:** Spec §9.2: the card takes the place of the answers, and Next question (See results on the last question) is pinned under it. A long card scrolls above the button and never pushes it off the screen (A11Y-03).
- **Tokens:** card.bg, text.primary, text.secondary, success, success.fill, success.onFill, error, error.fill, error.onFill, border, focus.ring, button.primary.*, button.tertiary.text. Type: title3 (result), callout 600 (answer line, sources), body (Inter, explanation), footnote 700 (Sources), headline 700 (tertiary). Space: lg card padding, md gaps, sm under the last button. Radius lg; source row sm when pressed or focused; Next capsule pill, buttonL.

#### 14.2 ResultSummary

The kind of quiz, the score large and in tabular figures, one mark per question, then time, XP with its bar, streak, the rank (the Global Daily only, DLY-06) and any badge earned (RES-01 step 6). Daily 5 is a personalised set, so it, a category quiz and a challenge show no rank row. Next quiz is pinned to the bottom of the screen at every size; the rest scrolls above it.

- **Role, label, state:** The kind and the score are one heading: “Global Daily. 6 of 8. 75% correct.” The marks are one image: “Results: correct, correct, incorrect, …”. Each row is one item: “Time, 1 minute, 40 seconds”, “XP earned, plus 80 XP. Level 5, 70 of 100 XP to level 6”, “Streak, 7 days”, “Your rank today, better than 72% of players today”, “Badge earned, 7-day streak”. While the rank is not known the row reads “Your rank today, your rank shows when this result syncs.” and is a polite live region that announces the rank when it arrives. A challenge result reads the outcome first (“Sam won, 3 to 1.”), then each player as one item: “Sam, won, 3 of 5 in 1 minute, 20 seconds. Results: correct, incorrect, …”. The sync line is a status: “Saved on this device. Syncs when you’re back online.”
- **Reading order:** 1. Heading, kind and score, as above (focus lands here when the summary appears, after the celebration’s announcement). 2. Image, the marks; in a challenge result instead: the outcome, then You, then the opponent (CHL-01). 3. Time. 4. XP earned, with the bar’s value in words. 5. Streak. 6. Your rank today (Global Daily only; live region). 7. Badge earned (only when one was earned). 8. Status, the sync line (only while waiting). 9. Button, “Review answers”. 10. Button, “Share result” (in a challenge: “Challenge back” or “Rematch”). 11. Button, “Challenge a friend” (in a challenge: “Share result”). 12. Button, “Next quiz” (pinned). When the rank arrives in place, focus and scroll position are kept.
- **Copy:** Rank label: “Your rank today” (as on board 13.6). Rank: “Better than 72% of players today”; not yet known: “Your rank shows when this result syncs.” Challenge outcome: “Sam won, 3 to 1.”, “You won, 4 to 2.”, “A tie: 4 of 5 each.” Durations as Intl.DurationFormat short English: “1 min, 12 sec”, “58 sec”, “1 min, 1 sec”; German “2 Min., 5 Sek.”. Singular and plural: “1 day”, “12 days”; “1 sec”, “12 sec”.
- **Rank row height:** At the default sizes both strings are laid out in the same cell, the absent one invisible and hidden from the screen reader, so the row takes the taller of the two and the buttons below never move. At accessibility sizes nothing is reserved (Next quiz is pinned, the rest scrolls): the row may grow by a line when the rank arrives, and focus and scroll position are kept.
- **XP and badges:** The XP row carries a stand-in for the XPBar (board 12.2) with its value in words; the bar fills at RES-01 step 3. A badge earned on this result gets its own row after the rank (step 6); none is drawn when none was earned. A streak milestone always brings its badge (STK-06).
- **Actions:** RES-02 and §9.3: **Next quiz** is the one primary (ink capsule), pinned to the bottom, in every result including a challenge. Review answers and Share result are secondary, side by side at the default size and stacked at the largest; Share result opens the share step (a form sheet) with the image and its text version. Challenge a friend is the tertiary button (decision 11), centred. A challenge result (CHL-01, CHL-05) puts its one-tap follow-up where Share result sits, as a secondary (decision 12): “Challenge back” for the player who received the challenge, “Rematch” for the one who sent it; Share result moves to the tertiary place.
- **Challenge comparison:** CHL-01: both players with score, time and the result per question, and the outcome as a sentence above them. The winner’s lane has a 3 pt ink border and a strong StatusTag “Won” (decision 10); a tie has neither, and the sentence says so. No rank row, no daily copy.
- **Largest text:** Next quiz is pinned to the bottom; the content scrolls above it (drawn as the first frame of a 390 × 760 window, the scroll indicator at the right). The other largest-size states show the whole scroll content unrolled, with Next quiz after it.
- **Target:** Next quiz: full width, 56 pt. Review answers and Share result: 56 pt tall, half width each (full width at the largest size). Challenge a friend: a 48 pt box, at least 48 × 48 (pt on iPhone, dp on Android). 12 pt between targets. Rows are not controls.
- **Haptic and sound:** **tap** on Next quiz. **selection** on Review answers, Share result, Challenge a friend, Challenge back and Rematch. **selection** beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two. Haptic and sound: none of its own at a reward; CelebrationLayer plays them (14.4).
- **Motion:** RES-01 order, after the celebration (14.4: up to 1,200 ms per reward): score and accuracy fade in (opacity, **base**, 250 ms); the marks fade and scale in together (**fast**, 150 ms); the XP bar fills (transform scaleX, **slow**, 400 ms); the streak row (**fast**); a badge row (**fast**). Only motion tokens: no stagger. The whole sequence runs about 1.1 s without a celebration, 2.3 s at most with one reward, and up to 1.2 s more for each further reward. The actions are on screen and tappable from the first frame; tapping one ends the sequence. The rank fades in when it arrives (**fast**).
- **Reduce Motion:** Everything is shown at once after a single 150 ms fade; no count-up, no fill sequence.
- **Text scaling:** All text is content and scales uncapped, including the XP words and the rank. A number keeps its “%” with a no-break space where the locale puts one (German “72 %”, as Intl gives it). At accessibility sizes the buttons drop their leading icons (13.2): Share result, Challenge back, Rematch and Challenge a friend show their label alone. At the largest size every capsule button takes radius xl instead of pill, as 13.1 and 13.2 draw it, so a wrapped label is a rounded rectangle, not an oval.
- **Tokens:** card.bg, text.primary, text.secondary, border, border.strong, surface.sunken, progress.correct.bg, progress.correct.mark, progress.incorrect.border, progress.incorrect.mark, xpbar.track, xpbar.fill, button.primary.*, button.secondary.*, button.tertiary.text. Type: display (score, tabular), headline (values, tabular), callout (labels), footnote (kind, XP words, sync line). Space: xl top and lg card padding, md gaps, xs under the kind. Radius lg card, sm marks, md sync strip.

#### 14.3 ShareCard

The image shared to other apps, drawn with Skia (ADR 0035). Spoiler-free: no question or answer text, only the brand, the date, the kind of quiz, the score, a result grid of one square per question, the streak, the mascot over its fan of cards and the link line “octoday.app”. Grid and fan are drawn at 5 (Daily 5), 6 and 10 (category quizzes) and 8 (the Global Daily, DLY-01), in both formats, and with German long strings.

- **Role, label, state:** In the app the preview is one image with one label: “Share image preview: Global Daily, December 11, 2026, 6 of 8, 12-day streak.” The mascot and its fan are hidden from the screen reader here, because they sit inside something that has its own label (the same rule as 15.3). What is shared: the image file and the text version together. A share sheet carries no alt text, so the description travels in the text version (14.5, the last section of this board).
- **Label for the receiver:** The image names the kind of quiz and the date in en-US (“Daily 5”, “Global Daily”, “Sports”, “Dec 11, 2026”), never a quiz number: a personalised Daily 5 has no number that means anything to the receiver. “octoday.app” never breaks across lines.
- **Result grid:** Correct: a filled square in the question’s category fill with a tick in its onFill. Incorrect: an outlined square with a cross. Shape and mark carry the result, not colour (A11Y-05). Every square has a 2 px ink edge, so bright fills hold on white. Portrait: one row up to 5, then two rows. Square: one row, the squares shrink to fit 10.
- **Long strings:** The score paper takes the full width in both formats, so a long title wraps onto a second line and “10 von 10” keeps the display size: it fits by layout, never by shrinking below the type scale.
- **Text size:** A fixed image: it does not follow the text-size setting, so it has no largest-text row. The in-app screen around it, and the text version, do.
- **Themes:** The image takes the theme the player has on when they share: light or dark, and the high-contrast version adds the 2 px edges.
- **Target:** The card is not a control. Sharing starts from the Share result button (secondary, ResultSummary).
- **Haptic and sound:** none: the card is not tappable.
- **Motion:** none: a still image.
- **Reduce Motion:** Nothing changes.
- **Tokens:** bg, text.primary, text.secondary, brand, brand.contrast, streak, category.<id>.fill and onFill. Radius cutPaper for the score paper; sm for the squares; lg for the preview corners. Space: xl frame padding, md paper padding, sm and xs gaps. Type: title3 800 (brand), display (score), headline (streak), footnote and caption.

#### 14.4 CelebrationLayer

Plays only on a named reward: a perfect score, a streak milestone, a level up or a badge (standards 3.4). Still frames per trigger: full, reduced and off, plus several rewards landing on one result. The layer sits above the content, never covers a control and never takes a tap: the Next quiz button under it stays usable.

- **Role, label, state:** The layer itself is hidden from the screen reader. Each reward is announced politely as it appears: “Perfect score. 5 of 5.”, then “Level 6.”, and so on. Then focus goes to the ResultSummary heading. The mascot and the shapes are decorative.
- **Single owner:** This layer is the only owner of the **milestone** haptic and the reward sounds; StreakFlame, XPBar, LevelBadge and BadgeTile play none of their own at a reward. **milestone** fires only for the triggers spec §12.6 lists (level up, streak milestone, badge): once per results sequence, with the first of those. A perfect score alone plays the **celebrate** sound and no haptic: the **correct** haptic of the last answer has already fired. Each reward plays its sound as it appears in the layer, never later: **celebrate** for a perfect score or a badge, **levelUp** for a level up, **streak** for a streak milestone. The later steps of RES-01 play no sound. Rewards are at least 800 ms apart, so no two sounds fall within 100 ms.
- **Several rewards:** A perfect score, a level up and a 7-day streak milestone (with its badge) on one result: four rewards, shown one after another in the same area, each for **celebrate** (800 to 1,200 ms), with a “1 of 4” count. Timeline: perfect score, **celebrate**, no haptic; Level 6, the **milestone** haptic and **levelUp**; 7-day streak, **streak**; the badge, **celebrate**. No second haptic. The announcement follows each reward.
- **Target:** None: pointer events pass through. The layer lives only in the area above the pinned Next quiz and is never taller than it. At the largest size every state draws the mascot at 64 pt (96 at the default size). Measured at the largest size in high contrast (the tallest theme): perfect score 401 pt, level up 325, streak milestone 393 (506 with Next quiz under it), badge 606; all fit the 636 pt above the pinned bar of a 390 × 760 window, and the several-rewards window’s tallest reward (4 of 4) is drawn inside it. Light and dark are 4 to 71 pt shorter. While it plays, the summary under it has not started yet (RES-01 step 1), so nothing beneath it is hidden; Next quiz stays visible and tappable.
- **Haptic and sound:** As under Single owner. The sound is paired with the reward text (A11Y-13); haptic and sound respect Settings › Sound and haptics (§7.11) and the system haptic setting.
- **Motion:** Full: flat paper shapes (triangles, discs, strips in category fills, bright ones with an ink edge) burst in a band above and beside the mascot, never over the reward text, and fall away (transform and opacity); the reward mark scales in (**bouncy** spring). All of it ends within **celebrate** (800 to 1,200 ms).
- **Reduce Motion:** Reduced: no particles and no scale. The static mascot and the reward mark fade in over 150 ms and stay.
- **Off:** Needs the PM’s ruling, so the state is marked PROPOSED: spec §12.9 names an “off” state and §7.11 has no setting for it. Drawn: the layer is not shown and the reward is text in place. Whatever turns it on, a sound or haptic setting never changes what is seen: muting sound keeps the full or reduced frames.
- **Text scaling:** The reward text and the “1 of 4” count are content and scale uncapped. The level number inside the mark is capped chrome (1.6×); the same value reads uncapped in “Level 6” beside it, in the announcement and, on iPhone, in the large content viewer on a long press.
- **Tokens:** surface, text.primary, text.secondary, brand, brand.contrast, streak, streak.tint, xp, xp.tint, level.bg, level.text, premium, premium.tint, category.<id>.fill. Motion: celebrate, bouncy. Haptic: milestone. Sound: celebrate, levelUp, streak.

#### 14.5 ShareCard text version and fallback

DLY-05 asks for an image and a text version: a symbol grid and the link. The text is sent beside the image and carries the description a share sheet cannot. If the image cannot be made, the text is offered alone (experience map D7).

- **Symbol grid:** Correct: ■ (U+25A0, a filled square). Incorrect: ⊠ (U+22A0, an outlined square with a cross). They differ by shape, not colour, and are plain text characters, not emoji, so no app recolours them. The line before the grid says the result in words (“6 of 8: 6 right, 2 wrong”; singular “1 wrong”), so a reader who skips the symbols loses nothing. The link line never breaks.
- **Spoken:** Written as a sentence in the first state: “Octoday Global Daily, December 11, 2026: 6 of 8, 6 right and 2 wrong, on a 12-day streak. octoday.app.” The symbol line repeats it; a screen reader names each symbol, which adds nothing the words have not said.
- **Role, label, state:** The preview is static text in the share step. The fallback appears in the share step’s form sheet (opened by Share result), the same sheet as board 16.3: on iPhone a Close button beside the title, on Android a drag handle that is a button (“Drag handle”, 48 dp). The text replaces the image preview: a heading, “Share your result”, the notice “We couldn’t make the share image”, the line under it, the text preview and a button, “Share as text”, the only primary in that sheet. Next quiz stays on the results behind the sheet.
- **Reading order:** 1. Heading, “Share your result”. 2. Button, “Close” (iPhone) or “Drag handle” (Android); either dismisses the sheet, as on 16.3. 3. Heading, “We couldn’t make the share image”. 4. Text, “You can still share your result as text.” 5. The text preview, read as one block. 6. Button, “Share as text”. Focus lands on the sheet heading when it opens. The iPhone grabber and the scrim are hidden.
- **Target:** Share as text: full width, 56 pt, at least 48 × 48 (pt on iPhone, dp on Android). Close: 44 pt, the system’s sheet control as on 16.3. Drag handle: 48 dp. At accessibility sizes Share as text drops its leading icon (13.2).
- **Haptic and sound:** **tap** on Share as text (the one primary in the share sheet). Close and the drag handle keep the system’s.
- **Motion:** The fallback fades in (opacity, **base**).
- **Reduce Motion:** Fade of 150 ms.
- **Text scaling:** In the app the preview and the fallback scale as content, uncapped; at accessibility sizes the preview in the sheet drops its box for rules above and below, so “octoday.app” keeps one line. In the receiving app the text takes that app’s own size.
- **Tokens:** surface, surface.sunken, text.primary, text.secondary, button.primary.*. Type: body (preview lines), code in type.family.mono (the symbol line), headline, callout, footnote. Radius lg.

### Board 15 Mascot

#### 15.1 Six states

Static images at MVP (spec §12.8). Each state is drawn at 200, 120 and 64 pt, with where it appears and what the screen reader hears.

- **Role, label, state:** An image. Decorative (hidden from the screen reader) wherever text beside it says the same thing, which is everywhere in the MVP. Where it stands alone, it is an image with the alt text in its column, for example “Octoday’s octopus, asleep”. It has no states to expose.
- **Target:** None: it is never a control on its own.
- **Haptic and sound:** none.
- **Motion:** MVP: none, a static image per state. V1: a Rive state machine (spec §12.9) once Rive suits Unistyles; idle may loop gently, the only looping thing allowed on a waiting screen (standards 3.6).
- **Reduce Motion:** MVP: nothing changes, the art is static. V1: every Rive state has a still pose, and these six are those poses; under Reduce Motion the still pose is shown and a state change is a fade of 150 ms at most.
- **Stand-in:** Concept drawings only. Final art, the stroke weights and the Rive file are DS-12.
- **Tokens:** brand (body), brand.contrast (eyes). Type for the captions: title3, footnote, callout, caption.

#### 15.2 In the four themes

Body in brand, eyes in brand.contrast, on bg and on surface. On a category paper the body takes the paper’s onFill and the eyes take the paper itself, so it holds on deep and bright papers in every theme. Contrast is measured from the tokens.

- **Role, label, state:** As above: decorative unless alone.
- **Colour:** Only ink or white, never a category colour (A11Y-05: it carries no state by colour). In dark themes brand is the light paper tone, so the octopus turns pale.
- **Check:** Every body-on-ground ratio is printed in its tile; the lowest is the dark theme’s Science paper, above the 3:1 needed for a graphic (A11Y-06).
- **Haptic and sound:** none.
- **Motion:** none.
- **Reduce Motion:** Nothing changes.
- **Tokens:** brand, brand.contrast, bg, surface, category.science.fill and onFill, category.sports.fill and onFill. Paper radius cutPaper; tiles lg.

#### 15.3 Over its fan of cards

One card per question, so nothing depends on eight (DS-01 finding 2): 5, 6, 8 and 10 cards. Card fills are the category fills; every card has an ink edge so bright fills hold on white and black alike, and the edge is pure black or white in high contrast.

- **Role, label, state:** Hidden from the screen reader wherever it sits inside something that has its own label: the ShareCard preview (14.3), a quiz card, an empty state. Alone, with nothing labelling it, it is an image read “8 cards, one per question” (the count follows the quiz: “1 card”, “5 cards”). 14.3 says the same.
- **Target:** None.
- **Haptic and sound:** none.
- **Motion:** MVP: none. V1 may deal the cards in (transform and opacity, **gentle**).
- **Reduce Motion:** The fan is drawn complete; no dealing.
- **Tokens:** brand (body and card edge), brand.contrast (eyes), category.<id>.fill for the cards.

#### 15.4 Size, clear space and misuse

The rules DS-12 and every screen keep.

- **Minimum size:** 48 pt. Below it the face stops reading.
- **Clear space:** A quarter of its width on every side.
- **Misuse:** Never recoloured outside ink or white, never stretched, never a button on its own (the “don’t” button here is not a real control in the app, so its target is not checked).
- **Reduce Motion:** Static at MVP; still poses in V1.
- **Tokens:** brand, brand.contrast, surface, surface.sunken, border.strong, success, error, button.primary.*.

#### 15.5 Beside text, at both text sizes

An EmptyState-like stand-in. The mascot keeps its size at the largest text setting; only the text beside it grows, and a side-by-side row stacks so the text keeps the full width. With reminders off, the card has a button to system Settings (experience map D4). A missed streak uses sleeping, never sad.

- **Role, label, state:** The mascot is decorative here (hidden from the screen reader): the heading says the same. Headings are headings; the body is text; each button is a button with its visible label.
- **Reading order:** Stacked: 1. Heading, “Nothing new today”. 2. Text, “You’ve played today’s quiz. The next one unlocks at midnight.” 3. Button, “Explore quizzes”. Reminders off: 1. Heading, “Reminders are off”. 2. Text. 3. Button, “Open Settings” (opens the app’s page in the system Settings). Missed streak: 1. Heading. 2. Text. Error (the ErrorState of 13.9 and 10.1, word for word): 1. Heading, “We couldn’t load today’s quiz”, announced with its line when the state appears. 2. Text, “Check your connection and try again.” 3. Button, “Try again”; while it retries it reads “Try again, busy” and focus stays on it. The mascot is hidden in every case.
- **Target:** Explore quizzes and Try again: primary, full width, 56 pt. Open Settings: secondary, 48 pt tall. Each is at least 48 × 48 (pt on iPhone, dp on Android).
- **Haptic and sound:** **tap** on Explore quizzes and Try again (primary, as on 13.9). **selection** on Open Settings (secondary). **selection** beyond option taps and chip toggles is proposed; spec §12.6 lists it for those two. No sound.
- **Icons:** At accessibility sizes a button loses its leading icon and shows its label alone (13.2, every variant): Open Settings is drawn so at the largest size; Try again has no icon at any size (as on 13.9). At the largest size every capsule button takes radius xl instead of pill (13.1, 13.2).
- **Pressed:** Every button: scale 0.98 (**instant**, **snappy**) plus a 12% veil of its own ink (board 13.1 draws the states). Under Reduce Motion: the veil alone.
- **Motion:** The empty state fades in (opacity, **base**).
- **Reduce Motion:** Fade of 150 ms.
- **Clear space:** Kept as 15.4 sets it, a quarter of the mascot’s width: 16 pt between the 64 pt mascot and the text beside it (or under it at the largest size) and from the card edge; 32 pt between the 120 pt mascot and the heading, and 32 pt above it.
- **Copy:** A missed streak is stated plainly with a way forward, no blame and no sad face: “Your 12-day streak ended yesterday. Play today’s quiz to start a new one.”
- **Tokens:** brand, brand.contrast, card.bg, text.primary, text.secondary, button.primary.*, button.secondary.*. Type: title2, body, headline, callout. Space: lg card padding, md and xs gaps. Radius lg; buttons pill; size targetBranded, buttonL.

### Board 16 Native parts: iPhone and Android

#### 16.1 1 Tab bar

**Amended 2026-12-20:** on Android, replaced by DS-13's tab bar ([ds-13-header-and-tab-bar.md](ds-13-header-and-tab-bar.md), ADR 0133); build Android from DS-13. On iPhone the header and the tab bar stay native (the owner's ruling of 2026-12-20, "iPhone navigation native, Android custom", ADR 0133): build iPhone from this section. The Android half below is kept for the record.

Four tabs (§8.1). iPhone: the system tab bar, floating on its material; the selected tab gets the platform’s capsule and the brand tint. Android: the Material 3 navigation bar; the selected tab gets the active pill. Labels are always shown.

- **Role, label, state:** tab bar with 4 tabs. Read: "Today, tab, 1 of 4, selected", "Explore, tab, 2 of 4". Selected is shown by shape (the capsule on iPhone, the pill on Android), weight and tint, so it reads in greyscale (A11Y-05).
- **Target:** iPhone: each tab ≥ 54 pt tall and about 80 pt wide. Android: each item 64 dp tall plus padding, about 90 dp wide. Both above 44 pt / 48 dp.
- **Largest text:** iPhone tab labels do not grow; touch and hold shows the Large Content Viewer (drawn with "Wettbewerb"). Android labels scale with the font and are capped at 1.6× (chrome); icons keep their dp size. Capped labels are readable uncapped in the screen-reader label and, on iPhone, the Large Content Viewer.
- **Long labels:** German at 1.6× on Android: a label that does not fit its item wraps to a second line, breaking at a syllable as drawn ("Wettbe-werb", "Entde-cken"), and the bar grows; no label is shortened. **The engineer must confirm what `NativeTabs` does at 200% on Android** (Material’s bar may hold labels to one line and truncate); report it if it truncates.
- **Haptic and sound:** The platform’s own; the app adds none. No sound.
- **Motion:** Platform: selection capsule and pill slide, bar minimises on scroll (iOS 26). No motion token applies.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** brand, brand.contrast (Android indicator icon), text.secondary, surface (Android bar), surface.raised (iPhone material stand-in), surface.sunken and border (capsule stand-in).

#### 16.2 2 Navigation header

**Amended 2026-12-20:** on Android, replaced by DS-13's header ([ds-13-header-and-tab-bar.md](ds-13-header-and-tab-bar.md), ADR 0133); build Android from DS-13. On iPhone the header and the tab bar stay native (the owner's ruling of 2026-12-20, "iPhone navigation native, Android custom", ADR 0133): build iPhone from this section, except that every screen shows only the standard (inline) title, never the large title, so Today's primary keeps its place at the largest text (ADR 0115, FE-28). Ignore what follows about the large title and its collapse. The Android half below is kept for the record.

Titles come from the navigator, never drawn by a screen. iPhone: large title that collapses to an inline title, back chevron with the previous title. Android: small top app bar with the up arrow.

- **Role, label, state:** The title is a heading: "Settings, heading". Back: "Profile, Back button" (iPhone), "Navigate up, button" (Android).
- **Reading order:** The platform’s order. 1. Back: "Profile, Back button" (iPhone) or "Navigate up, button" (Android). 2. "Settings", heading. Then the screen’s content. After a push, focus moves to the new title; after a pop, to the row that opened the screen.
- **Target:** iPhone back button 44 pt tall, at least 44 wide. Android up button 48 × 48 dp.
- **Largest text:** iPhone: the inline title and the back title stay at their size; the large title grows, capped at 1.6× as chrome, and wraps. Android: the title is capped at 1.6× and wraps to two lines, the bar grows. Capped titles are readable uncapped in the screen-reader heading and, on iPhone, the Large Content Viewer. The engineer confirms on device that neither platform truncates; if one does, report it.
- **High contrast:** The app passes text.primary and brand in their high-contrast values; the bar material turns opaque (Reduce Transparency).
- **Haptic and sound:** The platform’s own; the app adds none.
- **Motion:** Platform: the large title collapses on scroll; Android bar tone changes on scroll; push and pop transitions.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** brand (iPhone back tint), text.primary, bg, surface (Android scrolled bar), surface.raised (iPhone material stand-in), border (hairline).

#### 16.3 3 Bottom sheet: Report a problem

A form sheet (§8.2) for PLAY-05. The sheet is native; what is in it is the app’s: the question in Figtree, a native Picker for the reason, and the branded primary button.

- **Role, label, state:** Modal sheet "Report a problem"; focus moves to its title. Picker: "Reason, Wrong answer, pop-up button" (iPhone), "Reason, Wrong answer, drop-down list" (Android). Button: "Send report".
- **Reading order:** 1. "Report a problem", heading. 2. "Close, button" (iPhone) or "Drag handle, button" (Android). 3. "About this question. Which planet has the shortest day?", read as one text. 4. "Reason, Wrong answer", pop-up button (iPhone) or drop-down list (Android), collapsed. 5. "Send report", button. The grabber and the scrim are hidden. When the reason changes, focus stays on the picker and its new value is read.
- **Target:** Close 44 pt; drag handle 48 dp; Reason row 44 pt / field 56 dp; Send report at least 48 × 48 (pt on iPhone, dp on Android), drawn 56 tall and full width.
- **Detents:** iPhone: medium and large, grabber shown. Android: half-expanded and expanded. At accessibility sizes the sheet opens at its full-height detent. Swipe down or tap the scrim to dismiss.
- **Largest text:** The question, the reason and Send report are the app’s content and grow uncapped: the reason’s value moves under its label, Send report wraps and grows. The iPhone sheet title is a bar label and stays at its size; the Android title is content and grows.
- **High contrast:** Every container and control carries the 2 px edge; the scrim is the platform’s.
- **Haptic and sound:** Send report plays **tap** (the branded primary button). The sheet itself: the platform’s own.
- **Motion:** Platform: sheet slides up over the scrim. No motion token applies to the sheet.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface (sheet), surface.raised, surface.sunken, border.strong, text.primary, text.secondary, button.primary.bg, button.primary.text. Scrim: no token (see the report).

#### 16.4 4 Menu

Overflow actions on a quiz card (§8.2 native menu). iPhone: pull-down menu with trailing symbols. Android: dropdown menu with leading icons.

- **Role, label, state:** More options button, labelled with its quiz so a list of cards reads apart: "More options for The Thirty Years’ War, button, menu, expanded". Items: "Share quiz", "Report a problem", read as menu items.
- **Reading order:** 1. The card: "The Thirty Years’ War, 8 questions, about 4 minutes", one item. 2. "More options for The Thirty Years’ War", button. When the menu opens, focus moves to its first item; when it closes, focus returns to the More options button.
- **Target:** More options button 44 pt / 48 dp. Rows 44 pt (iPhone) and 48 dp (Android).
- **Largest text:** The card’s title and meta grow uncapped and wrap; the button stays at the top right. Menu items grow uncapped, the menu takes the full width and labels wrap.
- **High contrast:** The History paper takes its 2 px edge; the menu is opaque with its edge.
- **Haptic and sound:** iPhone plays its own menu haptic; the app adds none.
- **Motion:** Platform: the menu grows from the button.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface.raised (menu), surface.sunken (pressed), text.primary, text.secondary, border. The card: category.history.fill and onFill, radius cutPaper.

#### 16.5 5 Switch, Slider and Picker in a settings list

Settings (§7.11): Sound and haptics, Accessibility (all four rows: high-contrast theme, larger answer buttons, dyslexia-friendly font, Reduce Motion override; A11Y-12), Play. iPhone: inset grouped rows. Android: Material list items with the Material switch. At the largest size the control moves under its label and the label wraps.

- **Role, label, state:** Switch: "High-contrast theme, switch, off", "Reduce motion, switch, on"; each switch is drawn on and off (the second state flips them). Slider: "Volume, 70%, adjustable". Timer: "Timer, Extended ×1.5, pop-up button" (iPhone); on Android a list item, "Timer, Extended ×1.5, button", that opens the single-choice dialog drawn in 16.6. Footers are read after their group.
- **Reading order:** The platform’s order, top to bottom, each group heading first and its footer last. 1. "Sound and haptics", heading. 2. "Sound effects, switch, on". 3. "Music, switch, off". 4. "Volume, 70%, adjustable". 5. "Haptics, switch, on". 6. "Accessibility", heading. 7. "High-contrast theme, switch, off". 8. "Larger answer buttons, switch, off". 9. "Dyslexia-friendly font, switch, on". 10. "Reduce motion, switch, on". 11. Footer: "With Reduce motion off, Octoday follows your device’s setting." 12. "Play", heading. 13. "Timer, Extended ×1.5", pop-up button (iPhone) or button (Android). 14. Footer: "Speed still earns points, whichever you choose." Each row is one item; toggling keeps focus on the switch and reads its new state.
- **Reduce motion:** An override of the device setting: on, Octoday reduces motion even when the device does not ask; off, it follows the device (the footer says so). Default: off.
- **Target:** iPhone: rows ≥ 44 pt; switch 51 × 44. Android: rows ≥ 56 dp; switch 52 × 48 dp; slider 48 dp tall (44 dp handle); Timer row 72 dp.
- **State without colour:** Switch on and off differ by thumb position and size; the Android on thumb carries a check. iPhone users can turn on On/Off Labels.
- **iPhone switch colour:** The on track is the system’s own green, drawn with a stand-in colour: the system’s own; not a token. The app passes no tint; never the **success** token.
- **Haptic and sound:** The platform’s own on toggle. The app’s **selection** haptic is not added on top.
- **Motion:** Platform: thumb slides (Android thumb grows).
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface (iPhone grouped ground), surface.raised (rows), bg, border, border.strong, brand, brand.contrast, surface.sunken, text.primary, text.secondary. iPhone switch green: not a token.

#### 16.6 6 Picker and segmented control

Compete switches between Inbox and History with a segmented control; Settings picks the timer (A11Y-08): a menu on iPhone, on Android the same list item as 16.5 opening a single-choice dialog. Times of day use the platform’s own time picker (wheel on iPhone, dial on Android); not drawn.

- **Role, label, state:** Segment: "Inbox, tab, 1 of 2, selected". iPhone menu options: "Extended ×1.5, selected" (check mark). Android dialog: "Timer, dialog", then "Extended ×1.5, radio button, checked, 2 of 4".
- **Largest text:** When any segment label does not fit on one line in its segment, at any text size, **the app swaps the segmented control for a list of radio rows** on both platforms: the app’s choice of component (a `UISegmentedControl` cannot wrap a label). The German timer options need it already at the default size ("Ohne Zeit"), so they are drawn as radio rows there; at accessibility sizes every segmented control here becomes radio rows. The app measures the labels at layout time to choose. Selected keeps its check (iPhone) or filled radio (Android) and bold label. The iPhone timer value moves under its label; menu items and dialog rows grow uncapped.
- **Reading order:** Segments and radio rows: the platform’s order, left to right or top to bottom, each one item ("Ohne Zeit, radio button, checked, 4 of 4"). iPhone menu: 1. "Timer, Extended ×1.5", pop-up button. 2. The options in order; focus lands on the checked one when it opens. Android dialog: 1. "Timer", dialog title. 2. "Speed still earns points, whichever you choose." 3. The four radio rows. 4. "Cancel", button. When a menu or dialog closes, focus returns to the Timer row, which reads its new value.
- **Android dialog:** At the largest size the dialog does not grow past the platform’s maximum height (the screen less its margins): the supporting line and the four options scroll inside it, with dividers and a scroll indicator, while the title and Cancel stay in view. Choosing an option applies it and closes the dialog; Cancel, the back gesture or the scrim keep the old value. Focus starts on the checked option and returns to the Timer row.
- **Target:** iPhone segments 44 pt (the large control size); menu and radio rows 44 pt. Android segments 40 dp drawn, 48 dp target; radio rows 56 dp; Timer row 72 dp; Cancel 48 dp.
- **State without colour:** Selected segment: raised thumb and bold (iPhone); fill and a check (Android). Radio rows: check or filled dot, and bold.
- **Haptic and sound:** The platform’s own; the app adds none.
- **Motion:** Platform: the thumb slides; the menu grows from its anchor; the dialog fades and scales in.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface, surface.sunken, surface.raised, border, border.strong, brand, bg, text.primary, text.secondary.

#### 16.7 7 Header search bar

**Amended 2026-12-20:** on Android, replaced by DS-13's search field in the header (decision 10) ([ds-13-header-and-tab-bar.md](ds-13-header-and-tab-bar.md), ADR 0133); build Android from DS-13. On iPhone the header and the tab bar stay native (the owner's ruling of 2026-12-20, "iPhone navigation native, Android custom", ADR 0133): build iPhone from this section, with the search field under the standard (inline) title; ignore what follows about the large title. The Android half below is kept for the record.

Explore’s search (EXP-01, EXP-03). iPhone: the search field of the navigation bar under the large title. Android: the Material search bar, opening the search view. One placeholder on both: "Search quizzes and topics".

- **Role, label, state:** "Search quizzes and topics, search field" (the placeholder and the label are the same words). Clear: "Clear text, button". Suggestions are buttons read with their text.
- **Reading order:** The platform’s order. iPhone at rest: 1. "Explore", heading. 2. "Search quizzes and topics, search field". While typing: 1. The field with its text, "volca". 2. "Clear text, button". 3. "Cancel, button". 4. The suggestions in order, each a button. Android: 1. "Navigate up, button". 2. The field. 3. "Clear text, button". 4. The suggestions. When suggestions change, focus stays in the field.
- **Target:** iPhone field 44 pt, Clear 44, Cancel 44 tall. Android bar 56 dp, up and clear 48 dp, suggestion rows 56 dp.
- **Largest text:** The field, the query and Cancel are capped chrome (1.6×); the placeholder wraps and the field grows rather than truncate. Suggestions are content and grow uncapped. The engineer confirms on device that the native field does not truncate the placeholder; the screen-reader label reads it in full either way.
- **Haptic and sound:** The platform’s own; the app adds none.
- **Motion:** Platform: the large title hides and the field moves up; Android bar expands to the search view.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface.sunken or surface.raised (field), brand (caret, Cancel), text.primary, text.secondary, border, bg.

#### 16.8 8 Alert: a destructive confirmation

Alerts are for destructive confirmations only (§8.2). Delete account, from Settings, Privacy. The buttons are verbs; "Cancel" is the platform’s own word.

- **Role, label, state:** alert "Delete your account?" with its message read in full. Buttons: "Delete account" (destructive) and "Cancel". Focus starts on Cancel.
- **Target:** iPhone buttons 48 pt tall, full width. Android text buttons 48 dp tall.
- **Largest text:** Title, message and buttons grow uncapped. Neither alert grows past the platform’s maximum height (the screen less its margins): the message scrolls inside the alert, with dividers and a scroll indicator, while the title and the buttons stay in view. iPhone: the alert widens and its buttons stay stacked. Android: the buttons stack, end-aligned, Delete account above Cancel. Drawn scrolled to the top.
- **Reading order:** The platform’s order, top to bottom. iPhone: 1. "Delete your account?", alert title. 2. The message, read in full (it scrolls as the reader moves through it). 3. "Delete account", button, destructive. 4. "Cancel", button. Android: 1. Title. 2. Message. 3. "Cancel", button. 4. "Delete account", button; at the largest size the stack puts Delete account first, and it is read first. Focus starts on Cancel on both; when the alert closes, focus returns to the Delete account row in Settings.
- **State without colour:** Destructive is named by its words, "Delete account", not only by red.
- **High contrast:** The destructive label takes the high-contrast **error** value; the alert and its buttons carry the 2 px edge.
- **Haptic and sound:** The platform’s own. None from the app.
- **Motion:** Platform: the alert scales and fades in over the scrim.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface.raised (iPhone), surface (Android), surface.sunken (iPhone button ground), error (destructive), brand, text.primary, text.secondary.

#### 16.9 9 What the app passes, what the platform keeps

For the engineer: one line per native part. Anything not in "The app passes" is left at the platform default.

- **Rule:** Never dress one platform as the other: no ripple or floating action button on iPhone, no chevrons or iOS switches on Android (standards 1.10).
- **Type:** Chrome uses the system face so it scales with Dynamic Type and Android font scale. Figtree and Inter appear only in the app’s own content.
- **High contrast:** The app swaps every token above for its high-contrast value; the platform applies Increase Contrast, Reduce Transparency and high-contrast text itself.

## 7. Decisions

Design standards §5 asks for every new token or component to be listed.

1. **Four themes, not three.** High contrast exists for light and for dark, because a person who needs high contrast may also need a dark screen.
2. **The lightness tiers** (2.2). As a result Terracotta is now a dark brick (`#643628`), Violet and Moss are bright papers, and five hues changed their value from DS-01's study.
3. **New sub-tokens** on every status and category: `.fill`, `.onFill`, `.tint`, and `.ink` for categories. The bare status name is the text step. Spec §12.2 lists one value per status; one value cannot be both a field and text at 4.5:1.
4. **New semantic token `border.strong`**, for control edges that must reach 3:1 (the ring on an answer).
5. **`surface` is the warm paper `#F3F1EC`** that DS-01 called "sunken"; `surface.sunken` is one step darker, for pressed and disabled.
6. **The pass lines** in 2.7 are proposals. They bind a category fill against a state fill. Category inks against the Correct and Wrong text colours are measured and reported (board 4, `colour-vision.txt`): several fall under the fill's lines, because inks sit at the end of each ramp where hues converge. So an ink never carries a category or a result alone; the icon and the label do (§12.2, A11Y-05).
7. **Largest text** is the bigger of AX5 and 200% per token; chrome caps at 1.6 times; the countdown is fixed.
8. **The whole-string fallback rule** (3.2) and **Lexend** for the dyslexia setting (3.3).
9. **`celebrate` is 1000 ms** inside the spec's 800 to 1200.
10. **Answer buttons have no letters on phones.** The trailing ring is the mark. With a hardware keyboard each tile shows its key, 1 to 4.
11. **Locked is solid ink.** A choice goes from an outline (selected) to solid ink (locked) to its result, so the three read apart without colour.
12. **Semantic token `track`**: the empty part of every ring and bar. `surface.sunken` is a well that holds content and was too faint for an empty ring. `timer.track`, `goalring.track`, `xpbar.track` and `progress.track` all point at it. Every fill a track holds is asserted against it (3:1; 4.5:1 in high contrast). In the two high-contrast themes a track is a pale or deep neutral and always carries a 2 px `border.strong` edge. In light and dark an empty track is faint by design: the value is always in words beside it.
13. **Code colours** (spec §11.3, ADR 0063): `code.keyword`, `code.string` and `code.number` are the ink steps of the cobalt, teal and terracotta ramps; `code.text`, `code.comment` and `code.bg` point at `text.primary`, `text.secondary` and `surface.sunken`. All pass 4.5:1 on `code.bg` (7:1 in high contrast). Keywords are also bold and comments italic, so colour is never the only signal. Code is set in the type token `code`, in the platform's monospace; no third family is bundled.
14. **One minimum target for branded components, 48, on both platforms** (`size.targetBranded`): 48 pt on iPhone and 48 dp on Android, so one drawing meets A11Y-07 on both. Native controls keep the platform's own sizes.
15. **Haptics: one per tappable** (design standards 1.8). The primary button fires `tap`; every other tappable fires `selection`; an answer fires `selection` on the tap and `correct` or `wrong` at the reveal. Spec §12.6 lists `selection` for option taps and chip toggles only, so the wider use is proposed (section 8).
16. **Rewards have one owner.** `CelebrationLayer` plays the `milestone` haptic, once per results sequence, with the first level up, streak milestone or badge (spec §12.6); a perfect score alone has none, and each reward's sound as the reward appears in the layer (`levelUp`, `streak`, or `celebrate` for a perfect score or a badge). Several rewards on one result show one after another, in the area above the pinned Next quiz. StreakFlame, XPBar, LevelBadge and BadgeTile play none of their own.
17. **Pressed is scale 0.98 plus a 12% veil of the control's own ink** on every tappable, so a press shows in greyscale; under Reduce Motion the veil alone. There is no pressed fill token.
18. **Focus and selected never look alike.** Focus is `focus.ring`, 3 pt, 3 pt outside the component (on a category paper the ring inside the paper is `onFill`; on the toast it is `toast.text`). Selected is a 3 pt `brand` border on the component's own edge plus a tick disc.
19. **The tertiary button is always underlined**: weight 700, a 48 box, an optional leading icon, centred by default and start-aligned inside a card or a list. Read more, Report a problem, Challenge a friend and the toast's Undo are this one button.
20. **Two shared parts, specified on board 10.7**: `StatusTag` (strong, positive, neutral, outline; always words) and the thin `ProgressBar` (`progress.track`, `progress.fill`, always beside its value in words). They are parts of QuizCard, ChallengeCard, CategoryCard, BadgeTile and StreakFlame, listed here so the PM can decide whether §12.9 should name them (design standards §5).
21. **Text that carries a state, a count or a name is never capped.** Capped chrome (1.6 times) is only: native bar labels, the timer's seconds, the LevelBadge number and the number inside the DailyGoalRing. Each says where the same value can be read uncapped.
22. **The button on a category paper is the paper turned inside out**: background `category.<id>.onFill`, label `category.<id>.fill`. Inside out holds at least 4.97:1 in every theme and domain. Its sizes and states are the Button's.
23. **The mascot on a paper takes the paper's ink**: `onFill` body, `fill` eyes. A missed streak shows the sleeping mascot; the sad one is for errors only (spec §5 principle 5).
24. **At the largest text size** every capsule button uses radius `xl`, not `pill`, so a label that wraps is a rounded rectangle and not an oval; a card puts its action directly under its title; a full-screen result pins Next quiz to the bottom with the content scrolling above it; the ExplanationPanel opens expanded; the offline banner shrinks to the icon and the word "Offline".
25. **The daily card names "Science and 4 more subjects"**, not one category, because the Global Daily spans at least five domains (DLY-01).
26. **Copy.** "Continue quiz" and "Continue challenge" (DLY-04), "Rematch" and "Challenge back" (CHL-05), "Skip for now". Rank: "Better than 72% of players today". Waiting to sync: "Saved on this device. Syncs when you're back online." and "Your rank shows when this result syncs." Progress: "3 of 8 answered", then "6 of 8 correct". Durations and times as `Intl` gives them: "1 min, 12 sec", "8:00 AM". An expired challenge: "This challenge ended. It was open for 3 days."
27. **ChallengeCard has a seventh state, tied**, which the spec does not name. Only "Your turn" and in progress carry a primary button.
28. **Results.** "Next quiz" is the one primary button (RES-02). Only the Global Daily shows a rank (DLY-06); Daily 5, a category quiz and a challenge result have no rank row. In `explaining` the sources and "Report a problem" are always on screen (§10.2); "collapsed" clamps only the explanation's text.
29. **The XP bar spans the level being earned** ("12 of 100 XP to level 6"), so a session's gain is visible at every level (XP-02). The daily goal ring counts XP (XP-03); a new value cross-fades, because only the TimerRing may animate a stroke (ADR 0035). Meeting the daily goal plays no celebration.
30. **The share** has an image and a text version (DLY-05). The image follows the player's theme, carries the kind of quiz, the date and "octoday.app", and no quiz number. The text version tells correct from incorrect by shape (a filled square and a crossed square) and carries the description; it is also the fallback when the image cannot be made.
31. **Avatars are neutral**: `surface.sunken`, `text.primary` initials and a `border.strong` edge, so a category colour never sits beside a name it does not belong to. Initials do not scale with the text setting.
32. **Native parts keep the system typeface** and the platform's own sizes. The iPhone switch keeps the system's on-colour (never the `success` token); Android's switch takes `brand`. At accessibility sizes a segmented control becomes a list of radio rows, settings rows stack their value under their label, and alert buttons stack. The Android timer setting is one row that opens a single-choice dialog.
33. **The secondary button has an edge in every theme**: its `surface.sunken` fill plus a 2 pt `border.strong` edge (`button.secondary.border`, 3.45:1 or more on every ground). Without it the button was 1.05:1 to 1.25:1 on its ground, and it can be a card's only button. Disabled keeps a dashed edge, so the two differ.
34. **At accessibility text sizes a button drops its leading icon** and shows its label alone; rows keep their marks.
35. **Maths scales with the text at every size.** A formula wider than the card scrolls sideways in its own row with a scroll indicator and the hint "Swipe to see the rest"; a tap opens it in the zoom view. Code scrolls the same way at the default size and soft-wraps between tokens, with a continuation mark, at accessibility sizes. On a category paper the indicator is drawn in the paper's `onFill` (an outline track, a solid thumb).
36. **The toast sits at the top, under the header, on a screen with a pinned primary action** (the session, review, results) and above the tab bar elsewhere. A toast with an action stays while a screen reader is on or the text is an accessibility size; an error toast never leaves by itself.
37. **Disabled has a dashed edge**: a 2 px dashed `border.strong`, with the reason in text beside the control.
38. **Long single words get soft hyphens** at every text size (Entertainment at a 375 pt phone's card width breaks as "Entertain-ment"); the app sets hyphenation on these labels.

No ADR was needed: nothing here changes a library or a package boundary. Where a decision extends the spec (the four themes, the sub-tokens, `selection` on every tappable that is not the primary button, the code colours), it is listed in section 8 for the PM's ruling.

The independent critique and the answer to each of its findings are in [`ds-03-critique.md`](ds-03-critique.md).

## 8. Open points for the PM

1. The choices carried from DS-01. The typeface is settled (the owner confirmed Figtree with Inter on 2026-11-14). Still open, and drawn here as proposed: no answer letters on phones (decision 10). The other two, the answer zone at about half the screen and the native header on Today, are screen layout and are drawn in DS-04; this system supports either ruling.
2. Experience map Q7: the completed daily card stays until the player leaves Today; from the next visit that day a compact card leads with the countdown and keeps the score. Drawn on board 10 and marked proposed.
3. Experience map Q10: an error inside the session offers "Try again" (back to loading) and "Close" (goes back). Drawn on board 13 and marked proposed.
4. The pass lines in 2.7 are proposals.
5. XP gold and Sunflower are nearly one colour, Warning sits near both, and the flame sits near Wrong for deuteranopia. Each is kept apart by icon and number. If the PM wants them apart by colour too, XP could move toward a paler cream-gold, at the cost of the brand's warmth.
6. Spec §12.2 gives one value per status colour and three themes; decisions 1 and 3 extend it. The spec needs a line saying so.
7. **`motion.spin`** (one turn of a loading spinner per 1000 ms, linear) is new to spec §12.5, which has no token for a repeating turn. **`milestone` on a perfect score**: §12.6 lists level up, streak milestone and badge, so a perfect score alone plays `celebrate` and no `milestone` haptic.
8. **Haptics.** `selection` on every tappable that is not the primary button (decision above) extends spec §12.6. Rule or amend.
9. **Design standards 4.1 against the spec.** "Next question" (§9.2) and "Next quiz" (RES-02) have no verb. They are drawn as the spec words them.
10. **CelebrationLayer "off"** (§12.9). §7.11 lists no celebrations setting, so "off" is drawn as Reduce Motion with sound and haptics off: the reward's words only. Confirm the reading.
11. **Category inks against Correct and Wrong** fall under the fills' lines in several pairs (board 4). Drawn as: an ink never carries meaning alone. **Ruled 2026-12-11 by the owner:** §12.2's line binds fills only; inks need only meet text contrast. §12.2 amended; the inks stay as drawn.
12. **Question types without a component.** Spec §7.4 makes `type_answer` and `ordering` MVP types; §12.9 lists no text input and no ordering row, so neither is drawn here (A11Y-09's drag alternative needs one).
13. **A result the server rejects** has no state. Pending sync draws waiting, synced and "couldn't sync yet"; a rejection needs a ruling on what the player is told.
14. **Proposals drawn and marked on the boards**: the compact countdown card (map question 7), the goal ring opening a goal picker (map question 9), the session error's "Try again" and "Close" (map question 10), the picture that fails showing its alt text with "Reload picture" (map question 23).
15. **Numbers the spec does not give**, chosen here: the skeleton shows "Loading…" after 3 s, "Still loading" after 6 s and hands over to ErrorState at 10 s; a picture counts as slow after 2 s; "couldn't sync yet" shows after 3 failed sends.
16. **To confirm on devices in FE work**: what NativeTabs does with German labels at Android's 200% (the board draws two lines; Material may truncate); whether the native header and search field wrap at AX5; iOS 26's back title and search placement.
17. **Ten questions at the default text size** leave each ProgressSegment 14 pt wide once points sit in the session header (board 9.4). It holds its mark, but it is tight.
18. **Should a shared image use the sender's high-contrast colours?** Drawn as following the sender's theme.
19. **Where does a selected CategoryCard appear?** Drawn for editing interests in Settings; the spec puts only chips in onboarding. **What does a disabled CategoryChip mean?** Drawn as "no quizzes in your language yet", a guess.
20. **Copy invented here** for the PD to confirm: the missed-streak line, the challenge result heading, "We couldn't make the share image", the delete-account alert (map question 20).
21. **`docs/design/screens.md`** (design standards 1.14) is DS-09's file; DS-03's artboards are indexed in section 1 of this document until it exists.

## 9. Not provable here

- Nothing has run on a simulator or an emulator: there is no app code before G1. Largest text, the screen reader, Reduce Motion and the themes are proven on artboards only. The gallery route (spec §12.9, ADR 0043) is where they are proven on devices.
- The mascot, the domain icons and the badges are stand-in drawings. Final art is DS-12.
- Font licences were read from the publishers' pages, not from the files: the files served by Google Fonts carry no licence text. Confirm when the files are added.
- Haptics and sounds are named and specified, not felt or heard.

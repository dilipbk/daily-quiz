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
| 1 Colour, light | `ds-01-colour-light.dc.html` | 1240 × 4582 | §12.2, A11Y-06 |
| 2 Colour, dark | `ds-02-colour-dark.dc.html` | 1240 × 3034 | §12.2, A11Y-06 |
| 3 Colour, high contrast | `ds-03-colour-high-contrast.dc.html` | 2360 × 3034 | §12.2, A11Y-06, A11Y-12 |
| 4 Colour vision | `ds-04-colour-vision.dc.html` | 2212 × 4931 | §12.2, A11Y-05; DS-01 finding 1 |
| 5 Light hues on a pale ground | `ds-05-papers-on-ground.dc.html` | 1440 × 2526 | §12.2, A11Y-06; DS-01 finding 5 |
| 6 Type | `ds-06-type.dc.html` | 1760 × 4598 | §12.3, A11Y-03, A11Y-12; DS-01 finding 4 |
| 7 Space, shape, elevation, motion, haptics and sound | `ds-07-space-motion.dc.html` | 1760 × 2958 | §12.4 to §12.8, A11Y-04, A11Y-07, A11Y-13 |
| 8.1 AnswerButton: text | `ds-08-answer-question-1.dc.html` | 2456 × 3547 | §12.9, §9.2, A11Y-01, A11Y-05, A11Y-07, A11Y-11, A11Y-12 |
| 8.2 AnswerButton: image | `ds-08-answer-question-2.dc.html` | 2456 × 2650 | §12.9, §9.2, A11Y-01, A11Y-05, A11Y-07, A11Y-11, A11Y-12 |
| 8.3 QuestionView | `ds-08-answer-question-3.dc.html` | 2456 × 4411 | §12.9, §9.2, A11Y-01, A11Y-05, A11Y-07, A11Y-11, A11Y-12 |
| 8.4 Accessibility settings and sizes (A11Y-12) | `ds-08-answer-question-4.dc.html` | 2456 × 1034 | §12.9, §9.2, A11Y-01, A11Y-05, A11Y-07, A11Y-11, A11Y-12 |
| 9.1 TimerRing | `ds-09-timer-progress-1.dc.html` | 2456 × 1708 | §12.9, §9.2, §10.3, D13, A11Y-01, A11Y-04, A11Y-05, A11Y-07, A11Y-08 |
| 9.2 TimerBar | `ds-09-timer-progress-2.dc.html` | 2456 × 1258 | §12.9, §9.2, §10.3, D13, A11Y-01, A11Y-04, A11Y-05, A11Y-07, A11Y-08 |
| 9.3 ProgressSegments | `ds-09-timer-progress-3.dc.html` | 2456 × 2794 | §12.9, §9.2, §10.3, D13, A11Y-01, A11Y-04, A11Y-05, A11Y-07, A11Y-08 |
| 9.4 In context: the session header | `ds-09-timer-progress-4.dc.html` | 2456 × 2382 | §12.9, §9.2, §10.3, D13, A11Y-01, A11Y-04, A11Y-05, A11Y-07, A11Y-08 |
| 10.1 DailyCard on a deep paper (Science) | `ds-10-cards-1.dc.html` | 2456 × 12548 | §12.9, §9.1, DLY-04, DLY-06, RES-05, OFF-03, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.2 DailyCard on a bright paper (Sports) | `ds-10-cards-2.dc.html` | 2456 × 8677 | §12.9, §9.1, DLY-04, DLY-06, RES-05, OFF-03, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.3 QuizCard S: list row | `ds-10-cards-3.dc.html` | 2456 × 3595 | §12.9, §9.1, DLY-04, DLY-06, RES-05, OFF-03, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.4 QuizCard M: grid tile | `ds-10-cards-4.dc.html` | 2456 × 3032 | §12.9, §9.1, DLY-04, DLY-06, RES-05, OFF-03, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.5 QuizCard L: feature card | `ds-10-cards-5.dc.html` | 2456 × 4890 | §12.9, §9.1, DLY-04, DLY-06, RES-05, OFF-03, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 10.6 ChallengeCard | `ds-10-cards-6.dc.html` | 2456 × 10346 | §12.9, §9.1, DLY-04, DLY-06, RES-05, OFF-03, CHL-03, CHL-05, A11Y-01, A11Y-05, A11Y-07 |
| 11.1 CategoryChip: states | `ds-11-category-1.dc.html` | 2456 × 2616 | §12.2, §12.9, ONB-01, EXP-01, EXP-04, A11Y-01, A11Y-05, A11Y-07 |
| 11.2 CategoryChip: interests picker and filter row | `ds-11-category-2.dc.html` | 2456 × 6713 | §12.2, §12.9, ONB-01, EXP-01, EXP-04, A11Y-01, A11Y-05, A11Y-07 |
| 11.3 CategoryCard: states | `ds-11-category-3.dc.html` | 2456 × 4931 | §12.2, §12.9, ONB-01, EXP-01, EXP-04, A11Y-01, A11Y-05, A11Y-07 |
| 11.4 CategoryCard: all eleven (Explore, EXP-01) | `ds-11-category-4.dc.html` | 2456 × 5305 | §12.2, §12.9, ONB-01, EXP-01, EXP-04, A11Y-01, A11Y-05, A11Y-07 |
| 12.1 StreakFlame | `ds-12-progress-rewards-1.dc.html` | 2456 × 5084 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 12.2 XPBar | `ds-12-progress-rewards-2.dc.html` | 2456 × 2831 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 12.3 LevelBadge | `ds-12-progress-rewards-3.dc.html` | 2456 × 1234 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 12.4 DailyGoalRing | `ds-12-progress-rewards-4.dc.html` | 2456 × 3548 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 12.5 BadgeTile | `ds-12-progress-rewards-5.dc.html` | 2456 × 3767 | §12.9, §6.3, §6.4, §6.7, §9.1, STK-01, STK-04, STK-06, XP-02, XP-03, BDG-01, A11Y-01, A11Y-05, A11Y-07 |
| 13.1 Button: variants and states | `ds-13-basics-1.dc.html` | 2456 × 5140 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.2 Button: sizes, icons and long labels | `ds-13-basics-2.dc.html` | 2456 × 2772 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.3 Avatar | `ds-13-basics-3.dc.html` | 2456 × 1726 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.4 Toast | `ds-13-basics-4.dc.html` | 2456 × 3373 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.5 OfflineBanner | `ds-13-basics-5.dc.html` | 2456 × 2893 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.6 Pending sync and the held rank (RES-05, DLY-06) | `ds-13-basics-6.dc.html` | 2456 × 2509 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.7 Skeleton | `ds-13-basics-7.dc.html` | 2456 × 2349 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.8 EmptyState | `ds-13-basics-8.dc.html` | 2456 × 4143 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 13.9 ErrorState | `ds-13-basics-9.dc.html` | 2456 × 4403 | §12.6 to §12.9, OFF-03, OFF-06, RES-05, DLY-06, A11Y-01, A11Y-04, A11Y-05, A11Y-07 |
| 14.1 ExplanationPanel | `ds-14-results-1.dc.html` | 2500 × 14243 | §12.9, §9.2, §9.3, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 14.2 ResultSummary | `ds-14-results-2.dc.html` | 2500 × 15534 | §12.9, §9.2, §9.3, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 14.3 ShareCard | `ds-14-results-3.dc.html` | 2500 × 4162 | §12.9, §9.2, §9.3, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 14.4 CelebrationLayer | `ds-14-results-4.dc.html` | 2500 × 8781 | §12.9, §9.2, §9.3, §12.5, RES-01, RES-02, RES-03, RES-05, DLY-05, DLY-06, A11Y-01, A11Y-02, A11Y-04, A11Y-05, A11Y-13 |
| 15.1 Six states | `ds-15-mascot-1.dc.html` | 2456 × 1118 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 15.2 In the four themes | `ds-15-mascot-2.dc.html` | 2456 × 1590 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 15.3 Over its fan of cards | `ds-15-mascot-3.dc.html` | 2456 × 814 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 15.4 Size, clear space and misuse | `ds-15-mascot-4.dc.html` | 2456 × 828 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 15.5 Beside text, at both text sizes | `ds-15-mascot-5.dc.html` | 2456 × 3589 | §12.8, §12.9, §12.5, A11Y-04, A11Y-05, DS-01 direction A |
| 16.1 1 Tab bar | `ds-16-native-1.dc.html` | 2080 × 2766 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.2 2 Navigation header | `ds-16-native-2.dc.html` | 2080 × 986 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.3 3 Bottom sheet: Report a problem | `ds-16-native-3.dc.html` | 2080 × 1042 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.4 4 Menu | `ds-16-native-4.dc.html` | 2080 × 1104 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.5 5 Switch, Slider and Picker in a settings list | `ds-16-native-5.dc.html` | 2080 × 3547 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.6 6 Picker and segmented control | `ds-16-native-6.dc.html` | 2080 × 1098 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.7 7 Header search bar | `ds-16-native-7.dc.html` | 2080 × 934 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.8 8 Alert: a destructive confirmation | `ds-16-native-8.dc.html` | 2080 × 1006 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |
| 16.9 9 What the app passes, what the platform keeps | `ds-16-native-9.dc.html` | 2080 × 1202 | §12.1, §12.9 native components, §8.1, §8.2, §7.11, A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-12 |

Every component board shows each state in light, dark, high contrast light and high contrast dark at the default text size, once in greyscale, and again in the four themes at the largest text size. Each section carries its annotation: role, label and state for the screen reader, the target size, the haptic and sound tokens, the motion and its Reduce Motion version, and the tokens used.

The boards are generated. Each one is rendered in a browser and checked by script before it is published: nothing leaves its frame, no text is clipped or truncated, no two text blocks overlap, and every control is at least 44 by 44. All 57 boards pass with no findings.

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
| `track` | `#D9D6CF` | `#3A3944` | `#7C7B88` | `#6A6976` |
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

A status colour has four parts. The bare name (`success`) is the step for text and icons on the ground. `.fill` is the field, `.onFill` the ink on that field, `.tint` the pale wash. `streak` is an icon colour only.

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

`checks/contrast.mjs` checks 632 pairs: every text and control pair that a component draws, in each of the four themes. Lines: text 4.5:1 and controls 3:1 in light and dark; 7:1 and 4.5:1 in high contrast. **0 failures.** The tightest pair in each theme:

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
- **Radius**: `sm` 8, `md` 12, `lg` 16, `xl` 24, `pill`, and `cutPaper` (28 22 30 20, clockwise from the top left) for a paper in a category colour.
- **Elevation**: one level, `float`. Light: `0 1px 2px rgba(23,22,28,0.08), 0 6px 16px rgba(23,22,28,0.06)`. Dark: none, the raised surface is the lift. High contrast: none, the border is the lift.
- **Sizes**: smallest target 44 pt on iPhone and 48 dp on Android, at least 8 apart. Buttons S 36 (its target stays 44 through hit slop), M 48, L 56. Answer buttons: at least 64; in the session 80 pt on iPhone and 88 dp on Android; 96 with "Larger answer buttons" (A11Y-07 asks for 56).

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

A white tile on the category tint. The trailing ring says "pick one" and becomes the tick or the cross. A choice goes from an outline (selected) to solid ink (locked) to its result, and every result carries a word and an icon as well as its colour.

- **Role, label, state:** button. Label: the answer text. States: selected, disabled. On reveal the result is announced once: "Correct. Jupiter." or "Incorrect. The answer is Jupiter." Focus then stays on the chosen answer.
- **Target:** Full width. Minimum height 64 pt (A11Y-07 asks for 56). The session stretches the four tiles to 80 pt on iPhone and 88 dp on Android; "Larger answer buttons" sets 96. Tiles are 12 apart.
- **Haptic and sound:** **selection** on tap. **correct** or **wrong** on reveal, with the sound of the same name. Sound is never the only signal: the caption, the icon and the colour change with it.
- **Motion:** Press: the tile scales to 0.98 (**instant**, snappy spring). Reveal: the result layer fades in over the tile (opacity, **fast**) and the mark scales from 0.6 to 1 (snappy spring).
- **Reduce Motion:** No scale on press or reveal. The result layer fades in over 150 ms.
- **Keyboard:** With a hardware keyboard each tile shows its key, 1 to 4, and the focused tile has a 3 px ring in focus.ring, 2 px off the edge (A11Y-11). On phones without one, no letters or numbers are shown.
- **Tokens:** answer.* in tokens.json. Text: headline. Radius lg. Shadow: the one float level, light theme only.

#### 8.2 AnswerButton: image

Two to a row at the default text size, one to a row at the largest. The label under the picture is always shown, and the picture carries alt text (A11Y-10).

- **Role, label, state:** button. Label: the answer text, then the image alt text. States and announcements as the text variant.
- **Target:** Each tile is at least 150 pt wide and taller than it is wide; the whole tile is the target.
- **Motion:** As the text variant.

#### 8.3 QuestionView

The question card is the category fill, with slightly uneven corners, on the category tint. A deep paper takes white ink and a bright paper takes black ink in every theme. It renders text and image blocks; maths and code arrive as images made at publish (ADR 0063).

- **Role, label, state:** The question text is a heading. When the question changes, focus moves to it (A11Y-02) and it reads: "Question 3 of 8. Science. Which planet has the shortest day?" The category icon is decorative; the label beside it is text.
- **Layouts:** Short: title2. Long (more than 90 characters): title3. It never goes below body. The card grows with its text and scrolls above the answers when the two no longer fit (§9.2).
- **Motion:** A new question: the card fades and rises 8 pt into place (opacity and transform, **base**, gentle spring), inside the 300 ms budget of §15.2.
- **Reduce Motion:** The card fades in over 150 ms; it does not move.
- **Tokens:** question.card.bg, question.card.text, question.ground. Radius: cutPaper (28 22 30 20).

#### 8.4 Accessibility settings and sizes (A11Y-12)

Larger answer buttons and the dyslexia-friendly font are settings; both can be on at once, in any theme. The high-contrast theme is in every matrix above.

- **Larger answer buttons:** Minimum height 96 pt and the text one step up, title3.
- **Dyslexia-friendly font:** Lexend replaces Figtree and Inter. The timer, scores and the countdown keep Inter, because Lexend has no tabular figures (board 6).

### Board 9 TimerRing, TimerBar and ProgressSegments

#### 9.1 TimerRing

A 40 pt ring at the trailing end of the header with the seconds left inside it, so the time is always text (A11Y-04). In the last 5 s the arc turns to the warning colour, thickens from 4 to 6 and the number sits on a filled disc: three changes, one of them colour. Paused swaps the number for a pause mark. Extended time adds “×1.5” or “×2” as text beside the ring; Untimed draws no ring at all.

- **Role, label, state:** One element, role timer (iOS: updates-frequently trait; Android: live region off). Label “Time left”; value “12 seconds”. The value updates once a second while a screen reader runs (§10.3) but is only announced at three moments: “5 seconds left” when the warning starts, “Paused” and “Time’s up”. Extended adds “Extended time, 1.5 times as long” to the label. Untimed: no element.
- **Target:** Not a control: the ring does nothing when tapped. 40 pt at the default size, 64 at the largest (chrome, capped at 1.6×).
- **Haptic and sound:** **tick** haptic and **tick** sound once in each of the last 3 s, paired with the number changing (A11Y-13). None while running or paused.
- **Motion:** Running: the arc sweeps a frame at a time on the UI thread from a Reanimated shared value (ADR 0035), linear over the limit. Warning: the disc fades in (opacity, **fast**) and pulses once a second, scale 1 to 1.08 and back (transform, **fast**). Time up: nothing moves; the session reveals.
- **Reduce Motion:** The arc steps once a second instead of sweeping (drawn above). No pulse in warning: the disc appears with a 150 ms fade and stays still. The number is unchanged, so the time stays readable as text.
- **Extended and Untimed (D13, A11Y-08):** The ring measures the player’s own limit (×1.5 = 30 s, ×2 = 40 s for a 20 s question). The speed bonus is still measured against the Standard limit; the ring does not show that line, so it never suggests that waiting costs points.
- **Tokens:** timer.track, timer.running, timer.warning, timer.paused, warning.fill, warning.onFill, text.primary, text.secondary. Number: footnote, Inter 700, tabular, chrome. Label: caption 700.

#### 9.2 TimerBar

A full-width 6 pt bar under the header that burns down with the ring. In the warning it grows to 8 pt and the seconds appear at its end on the same filled disc as the ring; paused greys it and adds the pause mark. It is a second view of the same clock, never the only one.

- **Role, label, state:** Hidden from the screen reader: the ring carries the time. Untimed: not drawn.
- **Target:** Not a control. Full width of the content, 6 pt (8 in the warning).
- **Haptic and sound:** None of its own; the ring’s tick covers both.
- **Why the number twice:** In the warning the bar repeats the ring’s seconds at its end, nearer the question, where the eyes are in the last seconds. Both come from the same value.
- **Motion:** The fill is drawn full width and scaled on x from 1 to 0 about its leading edge (transform, linear over the limit). The bar is drawn 8 pt tall and scaled to 0.75 on y until the warning, when it scales to 1 (transform, **fast**).
- **Reduce Motion:** Steps once a second with the ring; the warning thickness changes without a transition.
- **Tokens:** timer.track, timer.running, timer.warning, timer.paused, warning.fill, warning.onFill. High contrast adds a 1 px border edge to the track.

#### 9.3 ProgressSegments

One pill per question, 16 pt high so it can carry a mark, 4 pt apart, sharing the width. Four shapes that read in greyscale: solid with a tick (correct), outline with a cross (incorrect), the category fill with an ink edge (current), and an empty outline (upcoming). The current segment pairs any fill, bright or deep, with an ink edge, so it holds on every tint. Drawn at 5, 6, 8 and 10 questions.

- **Role, label, state:** One element, role image (iOS: a single accessibility element; Android: one node). Label: “Question 3 of 8. 2 correct, 0 incorrect.” At the end: “8 of 8 answered. 6 correct, 2 incorrect.” The segments are not read one by one.
- **Target:** Not a control. At 10 questions on a 390 pt iPhone each segment is about 21 pt wide; at the largest text size the row takes its own line (header below).
- **Haptic and sound:** None: the answer’s own **correct** or **wrong** covers it.
- **Motion:** On reveal the segment’s fill fades in (opacity, **fast**) and its mark scales from 0.6 to 1 (transform, **snappy**). The next segment’s fill and edge fade in as the question changes (opacity, **fast**).
- **Reduce Motion:** Fills and marks fade in over 150 ms; nothing scales.
- **Tokens:** progress.upcoming.border, progress.current.bg (category.<domain>.fill), progress.current.border, progress.correct.bg, progress.correct.mark, progress.incorrect.border, progress.incorrect.mark. Radius pill.

#### 9.4 In context: the session header

Close, segments and timer in one row at the default size; the timer bar under it. At the largest text size the row splits: close and the ring on the first line, the segments full width on the second, so each segment stays wide enough to carry its mark. Points (§9.2) are left out of this stand-in.

- **Reading order:** 1 Leave quiz (button). 2 Progress: “Question 3 of 8. 1 correct, 1 incorrect.” 3 Time left: “14 seconds”. Then focus moves to the question text (A11Y-02).
- **Target:** Leave quiz: 44 × 44 pt (iOS), 48 dp on Android, a 36 pt disc inside; 8 pt from the segments. 58 × 58 at the largest size.
- **Haptic and sound:** Leave quiz: **tap**, then the exit confirmation.
- **Untimed:** No ring and no bar: the segments run to the trailing edge and the question moves up 14 pt. Nothing says “Untimed” in the header; the setting is chosen in Settings, Play, whose description says speed still earns points (D13).
- **Tokens:** question.ground (category.<domain>.tint), surface.sunken, text.primary, and the three components’ tokens.

### Board 10 DailyCard, QuizCard and ChallengeCard

#### 10.1 DailyCard on a deep paper (Science)

All DLY-04 states, plus press, keyboard focus, the load failure condition and long text. A deep paper takes white ink. The button is the paper turned inside out: an onFill capsule with fill-coloured text, which keeps 4.97:1 or more in every theme.

- **Role, label, state:** A group (section) named "Today's quiz"; its parts read in order, then the one button. Available: "Science and 4 more subjects. Today's quiz. 8 questions, about 2 minutes." then button "Play today's quiz". In progress: "Question 3 of 8. 2 answered: 1 correct, 1 incorrect. 6 to go." then "Continue quiz". Completed: "Done for today. 6 of 8. 6 correct, 2 incorrect. 12 days in a row. Your rank appears soon. Saved on this phone. Syncs when you're back online." then "Share result", "Review answers". The mascot and the fan are hidden. When the rank arrives it is announced once, politely: "Better than 72% of players today".
- **Countdown:** Shown as "7 h 42 min" with tabular figures, updated each minute (not each second, so nothing ticks). Read as "Next quiz in 7 hours 42 minutes"; singular "1 hour 1 minute". Formatted with Intl (L10N-09). At 00:00 local time (DLY-02) the card becomes available.
- **Largest text:** The art drops under the text at 96 pt; buttons stack full width, lose their leading icon and take radius xl instead of pill, so a two-line label does not become an oval.
- **Target:** Primary button full width, 56 pt high. "Review answers" and "See today's result" 48 pt, full width, 8 pt below the primary. At the largest text size buttons grow with their text and stack.
- **Haptic and sound:** **tap** haptic on the primary button; no sound. The rank and the sync mark change without haptic or sound.
- **Motion:** Press: the button scales to 0.98 (**instant**, **snappy** spring). Change of state (in progress to completed, completed to compact): the content cross-fades (opacity, **base**). The rank fades into its held slot (opacity, **base**); the slot keeps its height, so nothing moves. The sync line fades out when the outbox empties (opacity, **fast**).
- **Reduce Motion:** No scale on press. Every change is a fade of at most 150 ms. The mascot is a static image in every state.
- **Offline (RES-05, OFF-03):** A finished daily waiting in the outbox shows the cloud line; it never blocks Share or Review. It goes when the result syncs; the rank then fills in (map D8).
- **Tokens:** category.<domain>.fill, category.<domain>.onFill (card, text, mascot, cells, button), radius cutPaper; button size buttonL / buttonM; type title1, display (score), title2 (countdown, tabular), callout, footnote, headline; space xl, lg, md, sm.

#### 10.2 DailyCard on a bright paper (Sports)

The same card on a bright paper, which takes black ink. Ink, mascot and button flip with the paper, never with the theme.

- **Role, label, state:** As on the deep paper.
- **Why two papers:** The lead category changes daily, so the card is drawn on both tiers. On a bright paper the capsule is ink with yellow text; on a deep paper it is white with blue text.
- **Haptic and sound:** As on the deep paper.
- **Motion:** As on the deep paper.
- **Reduce Motion:** As on the deep paper.
- **Tokens:** As on the deep paper.

#### 10.3 QuizCard S: list row

One row per quiz in a list. A small paper with the domain icon, the title, the meta and the state at the end. At the largest text size the state moves under the meta.

- **Role, label, state:** One button for the whole row. Label: title, domain, length, difficulty, state. "The Solar System, Science, 8 questions, Medium. New." / "World Capitals, Geography, 8 questions, Easy. In progress, 3 of 8 answered." / "Baking Basics, Food & Cooking, 8 questions, Hard. Completed, 6 of 8 correct." Children are hidden from the reader.
- **States without colour:** New: a solid "New" tag with a star. In progress: a pause icon, "3 of 8" and a bar. Completed: a tick disc and "6 of 8".
- **Target:** Full width, at least 64 pt high; rows 12 pt apart.
- **Haptic and sound:** **selection** on tap; no sound.
- **Motion:** Press: scale 0.98 (**instant**, **snappy**). The next screen pushes with the native stack transition.
- **Reduce Motion:** No scale; the native stack uses the system cross-fade.
- **Tokens:** card.bg, card.title, card.meta, card.border (high contrast only), category.<domain>.fill / .onFill (swatch), brand / brand.contrast (New tag, tick), border (bar track), brand (bar); radius lg; type headline, footnote, caption.

#### 10.4 QuizCard M: grid tile

Two to a row at the default text size, one to a row at the largest. Tiles in a row share the height of the tallest.

- **Role, label, state:** One button, labelled as the S card.
- **Target:** About 173 × 150 pt at 390 pt wide; 12 pt between tiles.
- **Haptic and sound:** **selection**; no sound.
- **Motion:** As S.
- **Reduce Motion:** As S.
- **Tokens:** As S.

#### 10.5 QuizCard L: feature card

Full width, for a featured or recommended quiz. The paper band carries the domain icon at size; an unfinished quiz shows Continue quiz.

- **Role, label, state:** One button, labelled as the S card; "Continue quiz" is drawn inside it and is not a second control, so the label ends "In progress, 3 of 8 answered. Continue quiz."
- **Target:** The whole card, full width, at least 240 pt high. The Continue quiz capsule is 48 pt high, but the target is the card.
- **Haptic and sound:** **selection**; no sound.
- **Motion:** As S.
- **Reduce Motion:** As S.
- **Tokens:** As S, plus button.primary.bg / .text for Continue quiz; type title2 for the title; radius cutPaper scaled 0.6 for the band.

#### 10.6 ChallengeCard

Who, the quiz, the state in a word and an icon, and one action. Won and lost differ by words and icon (trophy, flag), not by colour alone; a loss is stated as a fact, with no blame. Waiting has no button in the MVP (no Remind).

- **Role, label, state:** A group (article) read as one item: "Amira challenged you. World Capitals, Geography. Ends in 2 days." then button "Play challenge". The tag is read as part of the label ("Your turn"); the avatar is decorative. Waiting has no control: "Waiting for Amira. World Capitals, Geography. You scored 6 of 8. Amira has 3 days to play."
- **Copy:** Expiry after 72 h (CHL-03): "Ends in 2 days", "Ends in 1 day", then hours ("ends in 20 h", read "20 hours"). "Rematch" (you sent the first challenge) and "Challenge back" (you received it) are one tap each (CHL-05; experience map question 15).
- **Target:** Button full width, 48 pt high, 12 pt below the text. Cards 12 pt apart.
- **Haptic and sound:** **tap** haptic on the button; no sound.
- **Motion:** Press: the button scales to 0.98 (**instant**, **snappy**). A card that changes state cross-fades its content (opacity, **base**); a card leaving "Your turn" fades and the list closes up (opacity and transform, **base**, **gentle**).
- **Reduce Motion:** No scale; changes and removals are fades of at most 150 ms; the list closes up without movement.
- **Tokens:** card.bg, card.title, card.meta, card.border, button.primary.bg / .text, brand / brand.contrast (Your turn tag), text.primary (In progress outline tag), success.tint / success (You won tag), surface.sunken (Waiting, lost, tied), text.secondary (Ended), category.<domain>.fill / .onFill (avatar disc); radius lg, pill; type headline, footnote.

### Board 11 CategoryChip and CategoryCard

#### 11.1 CategoryChip: states

A 44 pt pill (48 dp on Android). Default is the category tint with the domain icon in the category ink; selected is the category fill, with a tick in place of the icon. A deep paper takes white ink and a bright paper black ink in every theme.

- **Role, label, state:** button with a selected state (aria-pressed; iOS accessibilityTraits button + selected; Android a checkable chip). Label: the domain name. Read: "Science, selected" or "Science". Disabled reads "Arts & Literature, dimmed" and the reason sits in text beside the group. The icon and the tick are decorative.
- **Target:** 44 pt high on iOS, 48 dp on Android; never narrower than 44. Chips sit 8 pt apart in both directions. At the largest text size the chip grows and its label wraps.
- **Haptic and sound:** **selection** on every toggle. No sound.
- **Motion:** Press: scale to 0.98 (**instant**, snappy spring). Toggle on: the fill fades in over the tint (opacity, **fast**) and the tick scales from 0.6 to 1 (**snappy** spring) as the icon fades out. Toggle off reverses.
- **Reduce Motion:** No scale. The fill and the tick cross-fade with the icon over 150 ms.
- **Tokens:** chip.default.bg, chip.default.icon, chip.default.text, chip.selected.bg, chip.selected.text, focus.ring, surface.sunken (pressed), text.secondary and border.strong (disabled). Type: headline. Radius pill; xl once the label wraps.

#### 11.2 CategoryChip: interests picker and filter row

Onboarding step 3 (ONB-01) is a wrapping multi-select group of all eleven; the counter under it says how many are picked and how many more are needed. Explore and Search filter by category with a single-select row that scrolls sideways (EXP-04: chips, never a dropdown).

- **Role, label, state:** Multi-select: a group labelled "Interests. Pick at least 3"; each chip as above. The counter is a polite live region: "2 picked. Pick 1 more.", then "4 picked". Single-select: a group labelled "Filter by category"; picking a chip selects it and clears the one before, and the result count is announced: "Science. 4 quizzes".
- **Target:** 44 pt chips, 8 pt apart. The filter row has the 16 pt gutter at its start and runs to the screen edge, so a cut chip shows there is more.
- **Haptic and sound:** **selection** per toggle. No sound.
- **Motion:** As the chip. The counter text changes without motion.
- **Reduce Motion:** As the chip.
- **Tokens:** As the chip; heading title2, intro body in text.secondary, counter footnote semibold.

#### 11.3 CategoryCard: states

A cut-paper card (uneven corners) in the category fill with onFill ink: the domain icon large, the label (title3) and the quiz count. Two to a row at the default text size, one to a row at the largest. Selected, used where the grid edits interests, adds a tick disc in the corner and a 3 pt ink ring 3 pt off the card.

- **Role, label, state:** button, read as one item: "Science, 24 quizzes" ("Words & Language, 1 quiz"; with progress "Geography, 24 quizzes, 12 of 24 played"). Where the grid picks interests it has a selected state: "Sports, 17 quizzes, selected". Icon, tick and progress bar are decorative; the words carry them.
- **Target:** The whole card: at least 148 pt high and half the content width less the gap (167 pt on a 390 pt phone). Cards are 24 pt (xl) apart, so the selection ring, 6 pt off the card, keeps 12 pt clear of the next card.
- **Haptic and sound:** **selection** when it toggles; none when it opens a domain (navigation). No sound.
- **Motion:** Press: scale to 0.98 and a veil of the ink colour at 12% opacity (**instant**, snappy spring). Select: the ring fades in (opacity, **fast**) and the tick disc scales from 0.6 to 1 (**snappy** spring).
- **Reduce Motion:** No scale. Ring and tick fade in over 150 ms.
- **Tokens:** category.<domain>.fill, category.<domain>.onFill, brand and brand.contrast (tick disc, ring), bg (ring gap), focus.ring. Type: title3, footnote. Radius: cutPaper (28 22 30 20). No shadow: cards lie flat.

#### 11.4 CategoryCard: all eleven (Explore, EXP-01)

The whole palette together in each theme: deep papers (Science, Math & Logic, History, Geography, Arts & Literature) with white ink, bright papers (Technology, Food & Cooking, Words & Language, Nature & Animals, Sports, Entertainment) with black ink. The greyscale panel shows the icon and the label are what tell them apart.

- **Role, label, state:** A list, "Browse by category", of 11 items; each card as above.
- **Target:** As the card.
- **Haptic and sound:** None on open.
- **Motion:** Opening a domain is the native push transition.
- **Reduce Motion:** The platform's own reduced transition.
- **Tokens:** As the card.

### Board 12 StreakFlame, XPBar, LevelBadge, DailyGoalRing and BadgeTile

#### 12.1 StreakFlame

The flame icon with the day count beside it. Lit today is a solid flame; every other state is an outline, and at risk and frozen add a mark (a clock, a snowflake) and say what is true in words. The flame colour sits close to the Wrong colour for some colour-blind players, so it is only ever an icon beside a number: never a field, never a text colour.

- **Role, label, state:** Inline: one image, label “Streak: 12 days. Played today.” (or “Not played yet today.”, “Play today to keep it.”, “Streak freeze used.”). Card: a group read as one item with the same words. Milestone: “Streak milestone: 7 days. A week in a row. You earned a streak freeze.” Not a control on its own; the Today header opens the streak sheet (V1, STK-07).
- **Sizes:** Inline 24 pt (Today header), card 40, hero 64 (milestone). Each grows 1.6× at the largest text size; the number grows with the text.
- **Copy:** Singular and plural: “1 day”, “12 days”; formatted with Intl plural rules (L10N-09). No blame and no false urgency (design standards 4.2): at risk says what to do, not what will be lost.
- **Haptic and sound:** Milestone only (3, 7, 14, 30, 50, 100, 365 days, STK-06): **milestone** haptic and the **streak** sound, with the hero shown. Lighting today’s flame: none of its own; the session’s results own that moment.
- **Motion:** Lit today: the flame swaps from outline to solid and scales 0.8 to 1 (transform, **bouncy**). Milestone: the disc and flame scale in from 0.6 (transform, **bouncy**) inside the **celebrate** window; marks fade in (opacity, **fast**).
- **Reduce Motion:** Swaps and the milestone fade in over 150 ms; nothing scales. No particles.
- **Tokens:** streak.lit, streak.inactive, streak.frozen, streak.tint, text.primary (clock mark), bg (mark ring), card.bg, card.title, card.meta. Number: Figtree 800, tabular.

#### 12.2 XPBar

A 12 pt pill with the level above it on the left and the XP count on the right. The gold fill is a bright paper, so it always carries its 1.5 px ink edge on the pale track. Counts follow the level curve of XP-02: level 5 arrives at 200 XP, level 6 at 300.

- **Role, label, state:** progressbar. Label: “Level 4. 160 of 200 XP.” Value 160, range 0 to 200. Filling adds “Plus 30 XP.” Level-up: “Level 5. New level.”, announced once.
- **Target:** Not a control. Full width of its card.
- **Haptic and sound:** Level-up only (XP-02): **milestone** haptic and the **levelUp** sound, paired with the new LevelBadge and the words “Level 5”. Filling: none.
- **Motion:** Filling: the fill scales on x about its leading edge from the old value to the new (transform, **slow**); “+30 XP” fades and rises 4 pt (opacity and transform, **base**). Level-up: the bar fills, holds, the LevelBadge scales in (transform, **bouncy**), then the bar resets to the next range behind a fade (**base**), all inside **celebrate**.
- **Reduce Motion:** The fill jumps to its new value with a 150 ms fade; the badge fades in. No scale.
- **Tokens:** xpbar.track, xpbar.fill, xpbar.edge, xp.fill and xp.onFill (the gain chip), text.secondary, card.bg. Label: headline; count: footnote 600, tabular.

#### 12.3 LevelBadge

The level as a solid ink shape: a slightly uneven cut-paper hexagon, so it never reads as the goal ring or an avatar. It widens for three digits; levels have no top (XP-02).

- **Role, label, state:** Image, label “Level 12”. Beside its own words (“Level 12”) it is hidden so the level is read once. States: idle, and level-up (drawn in the XPBar matrix).
- **Sizes:** 24, 32 and 48 pt; 38, 51 and 77 at the largest text size. The number is chrome, capped at 1.6×.
- **Haptic and sound:** None of its own; the XPBar’s level-up carries them.
- **Motion:** Level-up: scales from 0.6 to 1 (transform, **bouncy**).
- **Reduce Motion:** Fades in over 150 ms.
- **Tokens:** level.bg, level.text; high contrast adds a 2 px border edge. Number: Figtree 800, tabular.

#### 12.4 DailyGoalRing

The Today module for XP-03. The centre says “20 of 50 XP” until the goal is met; then the ring closes, a tick takes the centre and the words say “Goal met”. The whole module is a button that opens the goal picker (Casual 20, Regular 50, Serious 100 XP).

- **Role, label, state:** button. Label: “Daily goal. 20 of 50 XP.”; complete: “Daily goal. Goal met. 62 of 50 XP.” Hint: “Changes your daily goal.”
- **Target:** Full width of the content, at least 120 pt tall; the ring is 88 pt (141 at the largest size) with an 8 pt stroke.
- **Haptic and sound:** **selection** on tap. Meeting the goal: none; it is not a reward the spec names, so no celebration (design standards 3.4).
- **Motion:** The arc grows to its new value when Today appears after a session (an SVG stroke value on the UI thread, **slow**); the tick fades in (opacity, **fast**).
- **Reduce Motion:** The arc is drawn at its value; the tick fades in over 150 ms.
- **Tokens:** goalring.track, goalring.progress, text.primary, text.secondary, card.bg. Centre: title2 800 and caption 600, chrome.

#### 12.5 BadgeTile

A 104 pt square tile with the badge name under it. Unlocked: a disc of the category paper with its icon. Locked: the sunken tile with a lock, and how to earn it in words; in progress adds the count. New adds a small ink “New” capsule. At the largest text size the grid becomes one column so names and hints have the width.

- **Role, label, state:** button, opening the badge sheet. Label: “Lab regular. Unlocked.”, “Globetrotter. New.”, “Perfect day. Locked. Get every answer right in the Daily.”, “Bookworm. Locked, 6 of 10. Answer 10 Arts & Literature questions.”
- **Target:** The tile and its name: 104 pt wide and at least 128 tall; 12 pt between columns.
- **Haptic and sound:** **selection** on tap. Earning a badge: the **milestone** haptic, once, in the reward step; no sound of its own.
- **Motion:** Earned: the disc scales from 0.6 to 1 (transform, **bouncy**) and the “New” capsule fades in (opacity, **fast**). “New” clears the first time the badge sheet is opened.
- **Reduce Motion:** Fades in over 150 ms.
- **Tokens:** card.bg, badge.locked.bg, badge.locked.mark, category.<domain>.fill and .onFill (the disc), streak.tint and streak.lit (streak badges), brand and brand.contrast (“New”), text.primary, text.secondary. Radius lg.

### Board 13 Button, Avatar, Toast, OfflineBanner, Skeleton, EmptyState and ErrorState

#### 13.1 Button: variants and states

Primary is the ink capsule; secondary a sunken capsule; tertiary text only, still a 44 pt target; destructive the error fill. Pressed sinks the button (scale and a 12% veil of its ink). Loading swaps the label for a spinner without changing the width. Disabled uses its own colours and a dashed edge, and the screen says why in text beside it.

- **Role, label, state:** button. Label: the visible words ("Play quiz"). States: disabled ("Play quiz, dimmed"); busy while loading ("Play quiz, busy"; a Save button reads "Saving, busy"), when it also ignores taps. Focus stays on the button while it loads.
- **Target:** M 48 pt high, at least 44 pt wide; tertiary keeps the same 48 pt box with no fill. 8 pt between buttons. 48 dp on Android.
- **Haptic and sound:** **tap** on the primary only; none on the others. Sound **tap** only where Settings turns sounds on, paired with the press.
- **Motion:** Press: scale to 0.98 and the veil fades to 12% (**instant**, **snappy** spring). Loading: the label fades out and the spinner in (**fast**); the spinner turns until the work ends (rotation, a transform).
- **Reduce Motion:** No scale on press; the veil alone shows it. The spinner is replaced by a still ring with three dots that fade in turn (opacity only).
- **Tokens:** button.primary.bg/text, button.secondary.bg/text/border, button.tertiary.text, button.destructive.bg/text, button.disabled.bg/text, border.strong (disabled edge), focus.ring. Type headline. Radius pill (xl once the label wraps). Sizes buttonL, buttonM, buttonS.

#### 13.2 Button: sizes, icons and long labels

Three heights from tokens.size. S is for dense rows only and keeps a 44 pt hit area through hit slop. An icon-only button always carries a label. The German label shows a button wraps to two lines rather than cut its words. One primary per screen: the second action is secondary.

- **Role, label, state:** button. Icon only: the label is the action, "Share result", "Report question". A leading icon is decorative; the words are the label.
- **Target:** L 56, M 48, S 36 pt high. S is drawn smaller than 44 pt and is marked exempt on this board because hitSlop adds 4 pt above and below to reach 44 pt (the dashed box). Icon only: 44 × 44 pt (48 dp on Android).
- **Haptic and sound:** As the variant: **tap** on the primary.
- **Motion:** As above.
- **Reduce Motion:** As above.
- **Tokens:** size.buttonL, size.buttonM, size.buttonS, size.targetIos, size.targetGap; button.* as above.

#### 13.3 Avatar

A circle at 96, 64, 40 and 32 pt: a photo (a flat cut-paper stand-in here), initials on a category fill, or the person icon when there is neither. The LevelBadge stand-in sits on the corner at 64 and 96. The cosmetic frame is V1 and is not drawn.

- **Role, label, state:** image. Label: the person's name, "Maya Okafor". Beside a visible name it is hidden, so the name is not read twice. The LevelBadge reads "Level 12" as part of the profile header, not inside the avatar.
- **Target:** Not a control by itself. Where it opens a profile, the row or a 44 pt area around it is the target.
- **Haptic and sound:** None.
- **Motion:** None. A photo that loads late fades in over the initials (opacity, **fast**).
- **Reduce Motion:** The same fade, 150 ms.
- **Tokens:** category.arts.fill/onFill (initials; the hue is picked from the player id), surface.sunken and text.secondary (default), level.bg, level.text, bg (badge cut-out). Avatar and initials do not scale with text; the badge number is chrome, capped at 1.6×.

#### 13.4 Toast

An ink bar at the bottom, above the tab bar, with an icon and one line. It confirms; it never carries the only news of something that matters, which also appears where it happened.

- **Role, label, state:** status, announced politely: "Reminder set for 8:00". With an action: "Answer reported. Undo, button". The icon is decorative.
- **Target:** Undo: at least 44 × 44 pt inside a 56 pt bar. The bar sits 8 pt above the tab bar and never covers it.
- **Haptic and sound:** None on show; **tap** on Undo. No sound.
- **Motion:** Enters: rises 16 pt and fades in (transform and opacity, **base**, **gentle** spring). Leaves after 4 s: fades out (**fast**). The timer pauses while a screen reader focuses it or a finger rests on it.
- **Reduce Motion:** Fades in and out over 150 ms; no rise.
- **Tokens:** toast.bg, toast.text (also the focus ring on the ink bar: focus.ring is the same ink). Type callout medium, action headline. Radius lg. The one float shadow in light.

#### 13.5 OfflineBanner

A sunken strip under the header that pushes the content down instead of covering it. The player can keep playing: today's quizzes are already on the phone (OFF-01). It cannot be dismissed while offline; when the connection returns it confirms once and closes.

- **Role, label, state:** status. Announced once when it appears: "You're offline. Your answers are saved on this phone." Then "Back online. All synced." It is not focusable and has no close button.
- **Target:** None: it is not a control and covers none (OFF-06).
- **Haptic and sound:** None.
- **Motion:** Appears: the strip grows in height and fades in (transform scaleY of a clipping layer and opacity, **base**). The back-online state stays 3 s, then leaves the same way.
- **Reduce Motion:** The strip fades in and out over 150 ms and the content moves without animation.
- **Tokens:** banner.offline.bg, banner.offline.text. Type callout. Radius md. Content around it: card.bg, card.meta, title1.

#### 13.6 Pending sync and the held rank (RES-05, DLY-06)

A finished quiz waits in the outbox until it reaches the server (OFF-03). A small mark says so, on the results and on today's card, and never blocks anything. The percentile needs the server: until it arrives its row keeps its height and says so in words, never a spinner without end and never "0%".

- **Role, label, state:** Text, read in order: "Score, 7 of 8, Waiting to sync". "Your rank today, Your rank appears soon"; when it arrives the row is announced politely: "Your rank today, top 12%".
- **Target:** Not controls.
- **Haptic and sound:** None.
- **Motion:** When synced, the mark fades out and the rank fades in (opacity, **fast**); the row does not change height.
- **Reduce Motion:** The same fades, 150 ms.
- **Tokens:** text.secondary (mark and held text), card.bg, border, title3 and callout, footnote semibold. The cloudUp icon plus the words, so it reads without colour.

#### 13.7 Skeleton

Blocks in skeleton.bg in the shape of what is coming: a card, list rows, lines of text as tall as the text they stand for, so the page does not jump when it lands (EXP-05).

- **Role, label, state:** The container is a progress indicator labelled "Loading", busy; the blocks are hidden from the screen reader. When content lands, focus stays where it was.
- **Target:** None.
- **Haptic and sound:** None.
- **Motion:** An opacity pulse from 0.6 to 1 and back, **slow** each way, while loading. It is one of the few things that loops (design standards §3.6). Content replaces it with a cross-fade (**fast**).
- **Reduce Motion:** Static blocks at full opacity; content fades in over 150 ms.
- **Tokens:** skeleton.bg, card.bg. Radius sm (lines), md (picture), pill (button). Line heights from the type scale, so they grow at the largest text size.

#### 13.8 EmptyState

The mascot, a title, one line and one action that fills the gap. Plain and warm; nothing implies the player did something wrong.

- **Role, label, state:** The title is a heading; read in order: "No challenges yet. Challenge a friend to today's quiz. Challenge a friend, button". The mascot is decorative.
- **Target:** The action is an L or M button, full width, in the lower half of the screen.
- **Haptic and sound:** **tap** on a primary action.
- **Motion:** Fades in with the screen (opacity, **base**). The mascot is a static image at MVP.
- **Reduce Motion:** Fades in over 150 ms.
- **Tokens:** brand and brand.contrast (mascot), text.primary, text.secondary, button.*. Type title3, body.

#### 13.9 ErrorState

The sad mascot, what happened in plain words, and one thing to do. In the session (proposed for experience map question 10, waiting on the PM) it also offers Close: Try again returns to loading, Close goes back to where the session was opened.

- **Role, label, state:** The title is a heading and is announced when the state appears: "We couldn't load today's quiz. Check your connection and try again." Focus moves to the title. While retrying, "Try again, busy".
- **Target:** L buttons, full width, 8 pt apart.
- **Haptic and sound:** **tap** on Try again. No error haptic: nothing the player did went wrong.
- **Motion:** Fades in (opacity, **base**). Retrying uses the button's loading state.
- **Reduce Motion:** Fades in over 150 ms.
- **Tokens:** As EmptyState; border.strong for the "proposed" tag (board furniture for the PM, not shipped).

### Board 14 ExplanationPanel, ResultSummary, ShareCard and CelebrationLayer

#### 14.1 ExplanationPanel

After the reveal this card replaces the four answers (§9.2), with Next question pinned under it: the result as a word and an icon, then the explanation. Collapsed shows two lines and Read more; expanded shows the full text, the sources and Report a problem. The primary action sits below, outside the card, so it never scrolls away (A11Y-03).

- **Role, label, state:** The result line is a heading: "Incorrect", "Correct", "Time’s up". On reveal it is announced once: "Incorrect. The answer is Jupiter." Focus then moves to the panel heading. Read more is a button, label "Read more", state **collapsed** (aria-expanded false); after it, "Show less", **expanded**. Each source is a link, label the source name ("NASA Science: Jupiter facts"), opening in the in-app browser. "Report a problem" is a button and opens the report form sheet. The result icons are decorative; the word carries the result (A11Y-05).
- **Clamp:** Collapsed clamps the explanation to two lines on purpose (data-clamp): Read more is a real button and shows the rest. At the largest text size the clamp stays at two lines and the card grows with them.
- **Target:** Read more, Show less and Report a problem: at least 44 × 44 pt. Source rows: full width, 44 pt tall. Next question and See results: full width, 56 pt, an ink capsule. 12 pt between targets.
- **Haptic and sound:** **correct** or **wrong** fire on the reveal (AnswerButton), not again here. **tap** on Next question. Read more, sources and report: none.
- **Motion:** Reveal: the panel fades in and rises 8 pt (opacity and transform, **base**, gentle spring). Read more: the new text fades in (opacity, **fast**); the card height follows without a spring.
- **Reduce Motion:** The panel fades in over 150 ms and does not move. Read more swaps the text at once.
- **Placement:** Spec §9.2: after the reveal the card takes the place of the answers in the answer zone, and Next question (See results on the last question) is pinned under it. A long card scrolls above the button and never pushes it off the screen (A11Y-03).
- **Tokens:** card.bg, text.primary, text.secondary, success, success.fill, success.onFill, error, error.fill, error.onFill, border, button.primary.*, button.tertiary.text. Type: title3 (result), callout 600 (answer line), body (Inter, explanation), footnote 700 (Sources). Radius lg; Next capsule pill, buttonL.

#### 14.2 ResultSummary

The score first, large and in tabular figures, then one mark per question, then time, XP, streak and rank. The rank fills in when the server answers; until then its row keeps its height (D8). A pending mark shows when the result is waiting to sync and never blocks (RES-05).

- **Role, label, state:** The score is a heading, read "4 of 5. 80% correct." The marks are one image: "Results: correct, correct, incorrect, correct, correct." Each row is read as one item: "Time, 1 minute 12 seconds", "XP earned, plus 60 XP", "Streak, 12 days", "Today’s rank, top 18 percent". The waiting row reads "Today’s rank, your rank appears soon" and is a live region (polite) that announces the rank when it arrives. The sync line is a status: "Saved on this phone. Syncs when you’re back online." Buttons, in reading order: "Next quiz", "Review answers", "Share result", "Challenge a friend".
- **Copy:** Singular and plural: "1 day", "12 days"; "1 min 1 s". No blame on a low score: "1 of 5" and "Tomorrow is a new quiz."
- **Actions:** RES-02 and §9.3: **Next quiz** is the one primary (ink capsule). Review answers and Share result are secondary, side by side at the default size and stacked at the largest; Share result carries the share icon and opens the share sheet with the ShareCard. Challenge a friend is tertiary. One primary only (standards 1.7).
- **Target:** Next quiz: full width, 56 pt. Review answers and Share result: 56 pt tall, half width each (full width at the largest size). Challenge a friend: at least 44 × 44 pt. 12 pt between targets. Rows are not controls; each is at least 44 pt tall so the rank row keeps its height.
- **Haptic and sound:** **tap** on Next quiz, Review answers, Share result and Challenge a friend. The score itself: none (the CelebrationLayer owns **milestone** and **celebrate**).
- **Motion:** RES-01 order: score and accuracy fade in (opacity, **base**), the marks fill left to right (opacity and scale, **fast** each, 40 ms apart), the XP row counts up beside the XP bar fill (**slow**), the streak row last. The rank fades in when it arrives (**fast**).
- **Reduce Motion:** Everything is shown at once after a single 150 ms fade; no count-up, no fill sequence.
- **Tokens:** card.bg, text.primary, text.secondary, border, surface.sunken, progress.correct.bg, progress.correct.mark, progress.incorrect.border, progress.incorrect.mark, button.primary.*, button.secondary.*. Type: display (score, tabular), headline (values, tabular), callout (labels), footnote (sync line).

#### 14.3 ShareCard

The image shared to other apps, drawn with Skia (ADR 0035). Spoiler-free: no question or answer text, only the brand, the date and quiz number, the category, the score, a result grid of one square per question, the streak and the mascot over its fan of cards. Grid and fan are drawn at 5 (Daily 5), 6 and 10 (category quizzes) and 8 (the Global Daily, DLY-01), in both formats.

- **Role, label, state:** Shared as an image with alt text: "Octoday quiz 213, Global Daily: 6 of 8, 12-day streak." A category quiz reads "Octoday quiz 214, Sports: 4 of 6, 1-day streak." In the app the preview is one image with the same label. The text version (DLY-05) is sent beside it: a symbol grid and the link. If the image cannot be made, the text version is offered alone (D7).
- **Result grid:** Correct: a solid square in the question’s category fill with a tick in its onFill. Incorrect: an outline square with a cross. Shape and mark carry the result, not colour (A11Y-05). Every square has a 2 px ink edge, so bright fills hold on white. Portrait: one row up to 5, then two rows. Square: one row, the squares shrink to fit 10.
- **Text size:** A fixed image: it does not follow the text-size setting, so it has no largest-text row. The in-app screen around it does.
- **Themes:** The image takes the theme the player has on when they share: light or dark, and the high-contrast version adds the 2 px edges.
- **Target:** The card is not a control. Sharing starts from the Share result button (secondary, ResultSummary).
- **Haptic and sound:** none.
- **Motion:** none: a still image.
- **Reduce Motion:** Nothing changes.
- **Tokens:** bg, text.primary, text.secondary, brand, brand.contrast, streak, category.<id>.fill and onFill. Radius cutPaper for the score paper; lg for the preview corners. Type: title3 800 (brand), display (score), headline (streak), footnote and caption.

#### 14.4 CelebrationLayer

Plays only on a named reward: a perfect score, a streak milestone, a level up or a badge (standards 3.4). Three still frames per trigger: full, reduced and off. The layer sits above the content, never covers a control and never takes a tap: the Next quiz button under it stays usable.

- **Role, label, state:** The layer itself is hidden from the screen reader. The reward is announced once, politely, after the score: "7-day streak. A week in a row." The mascot and the shapes are decorative.
- **Target:** None: pointer events pass through to the screen below. Nothing it draws overlaps a button.
- **Haptic and sound:** **milestone** haptic and **celebrate** sound, once, when the reward appears. The sound is paired with the reward text (A11Y-13); both respect their settings.
- **Motion:** Full: flat paper shapes (triangles, discs, strips in category fills, bright ones with an ink edge) burst from behind the mascot and fall away (transform and opacity), the reward mark scales in (**bouncy** spring). All of it ends within **celebrate** (about 1 s, 800 to 1200 ms).
- **Reduce Motion:** Reduced: no particles and no scale. The static mascot and the reward mark fade in over 150 ms and stay.
- **Off:** With Celebrations off in Settings, only the reward text shows, in place; the haptic and sound follow their own settings.
- **Tokens:** surface, text.primary, text.secondary, brand, brand.contrast, streak, streak.tint, xp, xp.tint, level.bg, level.text, premium, premium.tint, category.<id>.fill. Motion: celebrate, bouncy. Haptic: milestone. Sound: celebrate.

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

- **Role, label, state:** Decorative where the count is in text beside it. Alone (the ShareCard preview, a quiz card) it reads “8 cards, one per question”.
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

An EmptyState-like stand-in. The mascot keeps its size at the largest text setting; only the text beside it grows, and a side-by-side row stacks so the text keeps the full width.

- **Role, label, state:** The mascot is decorative here: the heading says the same. Reading order: heading, body, button (“Explore quizzes”).
- **Target:** Explore quizzes: full width, 56 pt. Try again: 48 pt tall, secondary.
- **Haptic and sound:** **tap** on Explore quizzes and Try again.
- **Motion:** The empty state fades in (opacity, **base**).
- **Reduce Motion:** Fade of 150 ms.
- **Tokens:** brand, brand.contrast, card.bg, text.primary, text.secondary, button.primary.*. Type: title2, body, headline, callout.

### Board 16 Native parts: iPhone and Android

#### 16.1 1 Tab bar

Four tabs (§8.1). iPhone: the system tab bar, floating on its material; the selected tab gets the platform’s capsule and the brand tint. Android: the Material 3 navigation bar; the selected tab gets the active pill. Labels are always shown.

- **Role, label, state:** tab bar with 4 tabs. Read: "Today, tab, 1 of 4, selected", "Explore, tab, 2 of 4". Selected is shown by shape (the capsule on iPhone, the pill on Android), weight and tint, so it reads in greyscale (A11Y-05).
- **Target:** iPhone: each tab ≥ 54 pt tall and about 80 pt wide. Android: each item 64 dp tall plus padding, about 90 dp wide. Both above 44 pt / 48 dp.
- **Largest text:** iPhone tab labels do not grow; touch and hold shows the Large Content Viewer. Android labels scale with the font and are capped at 1.6× (chrome); icons keep their dp size.
- **Haptic and sound:** The platform’s own; the app adds none. No sound.
- **Motion:** Platform: selection capsule and pill slide, bar minimises on scroll (iOS 26). No motion token applies.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** brand, brand.contrast (Android indicator icon), text.secondary, surface (Android bar), surface.raised (iPhone material stand-in), surface.sunken and border (capsule stand-in).

#### 16.2 2 Navigation header

Titles come from the navigator, never drawn by a screen. iPhone: large title that collapses to an inline title, back chevron with the previous title. Android: small top app bar with the up arrow.

- **Role, label, state:** The title is a heading: "Settings, heading". Back: "Profile, Back button" (iPhone), "Navigate up, button" (Android).
- **Target:** iPhone back button 44 pt tall, at least 44 wide. Android up button 48 × 48 dp.
- **Haptic and sound:** The platform’s own; the app adds none.
- **Motion:** Platform: the large title collapses on scroll; Android bar tone changes on scroll; push and pop transitions.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** brand (iPhone back tint), text.primary, bg, surface (Android scrolled bar), surface.raised (iPhone material stand-in), border (hairline).

#### 16.3 3 Bottom sheet: Report a problem

A form sheet (§8.2) for PLAY-05. The sheet is native; what is in it is the app’s: the question in Figtree, a native Picker for the reason, and the branded primary button.

- **Role, label, state:** Modal sheet "Report a problem"; focus moves to its title. Picker: "Reason, Wrong answer, pop-up button" (iPhone), "Reason, Wrong answer, drop-down list" (Android). Button: "Send report".
- **Target:** Close 44 pt; drag handle 48 dp; Reason row 44 pt / field 56 dp; Send report 56 pt tall.
- **Detents:** iPhone: medium and large, grabber shown. Android: half-expanded and expanded. Swipe down or tap the scrim to dismiss.
- **Haptic and sound:** Send report plays **tap** (the branded button). The sheet itself: the platform’s own.
- **Motion:** Platform: sheet slides up over the scrim. No motion token applies to the sheet.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface (sheet), surface.raised, surface.sunken, border.strong, text.primary, text.secondary, button.primary.bg, button.primary.text. Scrim: no token (see the report).

#### 16.4 4 Menu

Overflow actions on a quiz card (§8.2 native menu). iPhone: pull-down menu with trailing symbols. Android: dropdown menu with leading icons.

- **Role, label, state:** More button: "More, button, menu, expanded". Items: "Share quiz", "Report a problem", read as menu items.
- **Target:** More button 44 pt / 48 dp. Rows 44 pt (iPhone) and 48 dp (Android).
- **Haptic and sound:** iPhone plays its own menu haptic; the app adds none.
- **Motion:** Platform: the menu grows from the button.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface.raised (menu), surface.sunken (pressed), text.primary, text.secondary, border. The card: category.history.fill and onFill, radius cutPaper.

#### 16.5 5 Switch, Slider and Picker in a settings list

Settings (§7.11): Sound and haptics, Accessibility (A11Y-12), Play. iPhone: inset grouped rows. Android: Material list items with the Material switch. At the largest size the control moves under its label and the label wraps.

- **Role, label, state:** Switch: "Sound effects, switch, on". Slider: "Volume, 70%, adjustable". Timer: "Timer, Extended ×1.5, pop-up button" (iPhone), "Timer, Extended ×1.5, button" opening a choice dialog (Android). Footer read after the row.
- **Target:** iPhone: rows ≥ 44 pt; switch 51 × 44. Android: rows ≥ 56 dp; switch 52 × 48 dp; Timer row 72 dp.
- **State without colour:** Switch on and off differ by thumb position and size; the Android on thumb carries a check. iPhone users can turn on On/Off Labels.
- **Haptic and sound:** The platform’s own on toggle. The app’s **selection** haptic is not added on top.
- **Motion:** Platform: thumb slides (Android thumb grows).
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface (iPhone grouped ground), surface.raised (rows), bg, border, border.strong, brand, brand.contrast, success (iPhone switch stand-in), surface.sunken, text.primary, text.secondary.

#### 16.6 6 Picker and segmented control

Compete switches between Inbox and History with a segmented control; Settings picks the timer from a menu (A11Y-08). Times of day use the platform’s own time picker (wheel on iPhone, dial on Android); not drawn.

- **Role, label, state:** Segment: "Inbox, tab, 1 of 2, selected". Menu options: "Extended ×1.5, selected" (iPhone check mark; Android highlighted row and check).
- **Target:** iPhone segments 44 pt (the large control size); menu rows 44 pt. Android segments 40 dp drawn, 48 dp target; options 48 dp.
- **State without colour:** Selected segment: raised thumb and bold (iPhone); fill and a check (Android).
- **Haptic and sound:** The platform’s own; the app adds none.
- **Motion:** Platform: the thumb slides; the menu grows from its anchor.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface.sunken, surface.raised, border, border.strong, brand, bg, text.primary, text.secondary.

#### 16.7 7 Header search bar

Explore’s search (EXP-01). iPhone: the search field of the navigation bar under the large title. Android: the Material search bar, opening the search view.

- **Role, label, state:** "Search quizzes and topics, search field". Clear: "Clear text, button". Suggestions are buttons read with their text.
- **Target:** iPhone field 44 pt, Clear 44, Cancel 44 tall. Android bar 56 dp, up and clear 48 dp, suggestion rows 56 dp.
- **Haptic and sound:** The platform’s own; the app adds none.
- **Motion:** Platform: the large title hides and the field moves up; Android bar expands to the search view.
- **Reduce Motion:** The platform’s own: iOS Reduce Motion cross-fades; Android “Remove animations” cuts the motion. Nothing to code.
- **Tokens:** surface.sunken or surface.raised (field), brand (caret, Cancel), text.primary, text.secondary, border, bg.

#### 16.8 8 Alert: a destructive confirmation

Alerts are for destructive confirmations only (§8.2). Delete account, from Settings, Privacy. The buttons are verbs; "Cancel" is the platform’s own word.

- **Role, label, state:** alert "Delete your account?" with its message read in full. Buttons: "Delete account" (destructive) and "Cancel". Focus starts on Cancel.
- **Target:** iPhone buttons 48 pt tall, full width. Android text buttons 48 dp tall.
- **State without colour:** Destructive is named by its words, "Delete account", not only by red.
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
6. **The pass lines** in 2.7 are proposals. They bind a category fill against a state fill. Ink and tint steps are reported only.
7. **Largest text** is the bigger of AX5 and 200% per token; chrome caps at 1.6 times; the countdown is fixed.
8. **The whole-string fallback rule** (3.2) and **Lexend** for the dyslexia setting (3.3).
9. **`celebrate` is 1000 ms** inside the spec's 800 to 1200.
10. **Answer buttons have no letters on phones.** The trailing ring is the mark. With a hardware keyboard each tile shows its key, 1 to 4.
11. **Locked is solid ink.** A choice goes from an outline (selected) to solid ink (locked) to its result, so the three read apart without colour.
12. **New semantic token `track`**: the unfilled part of a ring. `surface.sunken` was too faint for an empty goal ring or a spent timer, and in high contrast it could not sit between a black ground and a white arc. `timer.track` and `goalring.track` use it; `brand` on `track` is asserted at 3:1 (4.5:1 in high contrast).
13. **The button on a category paper is the paper turned inside out**: background `category.<id>.onFill`, label `category.<id>.fill`. The ink capsule fails on papers in the dark themes (1.4:1 on a bright paper), and a white button fails on a deep paper in dark (2.9:1). Inside out holds at least 4.97:1 in every theme and domain, because it is the same pair the paper already passes with. The focus ring on a paper is also `onFill`.
14. **The mascot on a paper takes the paper’s ink**: `onFill` body, `fill` eyes. So it is white on a deep paper and black on a bright one.
15. **At the largest text size a button whose label wraps uses radius `xl`, not `pill`**, because a pill with two lines becomes an oval. Buttons stack full width and drop their leading icon.
16. **The daily card names "Science and 4 more subjects"**, not one category, because the Global Daily spans at least five domains (DLY-01). Its share card says "Global Daily".
17. **Copy follows the spec’s verbs with an object**: "Continue quiz" and "Continue challenge" (DLY-04 says Continue; design standards 4 asks for more than "Continue" alone), "Rematch" and "Challenge back" (CHL-05).
18. **ChallengeCard has a seventh state, tied.** The app can reach it and the spec does not name it.
19. **Results: "Next quiz" is the one primary button** (RES-02). "Review answers" and "Share result" are secondary; "Challenge a friend" is tertiary.
20. **XP and goal numbers follow the spec’s curves**: "Level 4, 160 of 200 XP" (XP-02), and the daily goal ring counts XP, "20 of 50 XP" (XP-03). Meeting the daily goal plays no celebration: it is not one of the named rewards.
21. **A streak milestone names its reward**: "A week in a row. You earned a streak freeze." (STK-04). StreakFlame also has a "no streak yet, 0 days" state.
22. **The share image follows the player’s theme**, high contrast included. Its result grid uses solid squares with a tick and outline squares with a cross, each with an ink edge.
23. **Native parts keep the system typeface** for bars, sheet titles and list rows, so they follow Dynamic Type and Android font scaling by themselves. App content inside them keeps Figtree and Inter.
24. **The iPhone switch keeps the system’s own on-colour.** `brand` is near white in the dark theme and the system knob is white, so an "on" switch would vanish. Android’s switch takes `brand` and `brand.contrast`.
25. **Tab labels at the largest size**: iPhone keeps their size and relies on the system’s Large Content Viewer (touch and hold); Android caps them at 1.6 times.
26. **Disabled has a dashed edge.** A disabled chip or button keeps its disabled colours and adds a 2 px dashed `border.strong` edge, so it reads in greyscale; the screen says why in text beside it ("Pick 1 more to start.").
27. **Pressed is scale 0.98 plus a 12% veil of the control’s own ink**, so a press shows in greyscale too. A pressed chip uses `surface.sunken`.
28. **Selected**: on a chip the tick replaces the domain icon and the label still names the domain. On a CategoryCard it is a tick disc and a 3 pt `brand` ring 3 pt off the card; keyboard focus on a selected card sits further out, at 8 pt.
29. **Long single words get soft hyphens at the largest text size only** (Entertainment, Technology, Geography and the German labels). A chip whose label wraps goes from `pill` to `xl`.
30. **The focus ring on an ink surface (the toast) is `toast.text`**, because `focus.ring` is the same ink as the toast.
31. **Avatar initials sit on a category fill** chosen from the player id (proposed). Initials do not scale with the text setting.

No ADR was needed: nothing here changes a library, a package boundary or the spec's requirements.

## 8. Open points for the PM

1. The choices carried from DS-01. The typeface is settled (the owner confirmed Figtree with Inter on 2026-11-14). Still open, and drawn here as proposed: no answer letters on phones (decision 10). The other two, the answer zone at about half the screen and the native header on Today, are screen layout and are drawn in DS-04; this system supports either ruling.
2. Experience map Q7: the completed daily card stays until the player leaves Today; from the next visit that day a compact card leads with the countdown and keeps the score. Drawn on board 10 and marked proposed.
3. Experience map Q10: an error inside the session offers "Try again" (back to loading) and "Close" (goes back). Drawn on board 13 and marked proposed.
4. The pass lines in 2.7 are proposals.
5. XP gold and Sunflower are nearly one colour, Warning sits near both, and the flame sits near Wrong for deuteranopia. Each is kept apart by icon and number. If the PM wants them apart by colour too, XP could move toward a paler cream-gold, at the cost of the brand's warmth.
6. Spec §12.2 gives one value per status colour and three themes; decisions 1 and 3 extend it. The spec needs a line saying so.
7. Ring motion against the motion rule. The TimerRing and DailyGoalRing arcs animate an SVG stroke value on the UI thread (ADR 0035). Design standards 3.2 allows only transform and opacity. It needs either a named exception or a transform-based drawing (two rotating half-discs). An exception is proposed: the stroke runs on the UI thread and costs no layout.
8. The XP bar’s counter: total XP against the next threshold ("160 of 200"), as drawn, or XP inside the level ("40 of 80")? The spec does not say.
9. Rank wording (DLY-06): "Top 18%" on the results and "Better than 72% of players today" on the daily card are both drawn. One wording is needed.
10. Should a shared image use the sender’s high-contrast colours? Recipients do not share the sender’s setting. Drawn as following the sender’s theme.
11. The iPhone switch exception above: confirm that tint = `brand` applies everywhere except iPhone switches.
12. iOS 26 details to check on a device in FE work: whether the back button shows the previous title, and whether search sits in the navigation bar or the bottom toolbar. Both are the platform’s choice.
13. Tokens the boards did without, using the nearest semantic token and saying so in their notes: a scrim behind sheets (the platform’s own), a pressed colour for the primary button (pressed is scale 0.98 only), a small cut-paper radius (drawn as `cutPaper` scaled 0.6), and a progress bar on a card (`border` track, `brand` fill). DS-11 can add component aliases if it wants one name per use.
14. The time-of-day picker for reminders is named on board 16 but not drawn. It is the platform’s own wheel or dial.
15. Where does a selected CategoryCard appear? It is drawn for editing interests in Settings; the spec puts only chips in onboarding.
16. What does a disabled CategoryChip mean? Drawn as "no quizzes in your language yet", which is a guess.
17. The held rank row keeps its height at the default text size. At the largest size "Your rank appears soon" wraps to more lines than "Top 12%", so the row gets shorter when the rank arrives.
18. Does "Close" on the session error keep the run? Left to the ruling on experience map question 10.
19. Android’s 48 dp sizes are stated in the notes and on board 7; the component boards are drawn at iPhone sizes, and board 16 draws both platforms.
20. The secondary button and the skeleton are `surface.sunken` on `surface`, a low-contrast pairing in the light theme. Both are identified by their text or are decorative, so no ratio applies; in high contrast both carry the 2 px edge.

## 9. Not provable here

- Nothing has run on a simulator or an emulator: there is no app code before G1. Largest text, the screen reader, Reduce Motion and the themes are proven on artboards only. The gallery route (spec §12.9, ADR 0043) is where they are proven on devices.
- The mascot, the domain icons and the badges are stand-in drawings. Final art is DS-12.
- Font licences were read from the publishers' pages, not from the files: the files served by Google Fonts carry no licence text. Confirm when the files are added.
- Haptics and sounds are named and specified, not felt or heard.

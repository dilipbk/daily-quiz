# ENG-09 Lint: tokens-only styling and i18n-only text: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Ticket:** ENG-09, issue #131 · **Status:** APPROVED by the PM on 2026-12-11, D1 to D4 and D6 as written, D5 changed (below) · **Owner:** fullstack engineer · **Size:** M, confirmed. One package gains a pattern it doesn't have yet (local lint rules with their own tests), and the root ESLint config wires them to the app. No schema, contract or runtime code changes; nothing ships to a device.

**Goal:** `pnpm verify` fails when app code writes a raw colour, spacing, radius or typography value into a style, or writes user-visible text (JSX text, accessibility labels and hints, navigation titles) as a literal instead of an i18n message. The failure names the value, the rule and the way to fix it.

**Architecture:** two local ESLint rules in a small plugin inside `packages/config`, written with ESLint's own rule API and tested with ESLint's own `RuleTester` under Vitest. The root `eslint.config.js` turns them on for `apps/mobile/src` (and `apps/admin`, see D5), with tests and the FND-05 smoke shell exempted by name until FE-01 replaces the shell.

**Tech stack:** ESLint 9.39 (`RuleTester`, `ESLint#calculateConfigForFile`), typescript-eslint 8.72's parser for TSX in the tests, Vitest. **No new dependency;** the lockfile is untouched (BE-02 holds it).

**Spec and sources:** roadmap §7 (Architecture and reuse: "Colours, spacing, radii and font sizes come from tokens; user-facing text comes from i18n. Lint enforces both"), L10N-01 ("No hard-coded copy"), A11Y-01 (labels are user-visible text), ADRs 0033, 0044, 0070, `docs/coding-standards.md` CS-1, CS-12, CS-10, CS-30.

**Branch:** `chore/ENG-09-tokens-i18n-lint`, from `main` at `5320b18`. Pull request body: `Closes #131`.

## Changes during the build

The plan below is as approved. These are the places where what was built differs from it.

1. **D5, changed by the PM:** the admin console gets `repo/i18n-only-text` only. CMS-01 builds on React Admin's stock layout, whose MUI theme and `sx` spacing numbers would trip the tokens rule, so CMS-01 decides how the admin console is styled. The config test asserts the tokens rule is not set for an admin path. ADR 0102 says so.
2. **The plugin is TypeScript, not JavaScript with JSDoc.** This was the plan's named fallback. The base tsconfig already allows `.ts` imports with erasable syntax only, and Node 26 (the pinned runtime) loads the plugin as source when ESLint reads `eslint.config.js`, so the rules are type-checked and linted like the rest of the workspace. ESLint's types stop at ESTree, so `eslint-plugin/ast.ts` declares the few JSX shapes the rules read.
3. **Two exemption blocks, not one:** tests (`apps/{mobile,admin}/src/**/*.test.{ts,tsx}`) are a lasting exemption, and the smoke shell's three paths are a temporary one that FE-01 deletes. Keeping them apart means FE-01 deletes one whole block.
4. **The i18n rule's red step wasn't run on its own.** Its tests were written before the rule, but they were first run after it existed. The tokens rule's red run, the seeded `pnpm verify` run that fails on both rules, and the config test are the negative controls (CS-30).

## Changes after the independent review of #137

The PM relayed the review (no blockers). Each item was fixed test-first: 34 new cases were red before the change.

1. **`+`, `-` and templates.** `outcomes` follows both sides of `+`. The tokens rule also follows `-` and reports a template whose fixed parts hold a value. The colour check reports a template that builds a colour (`` `#${hex}` ``, `` `rgba(0, 0, 0, ${o})` ``).
2. **More text props and calls.** The i18n rule adds `subtitle`, `description`, `message`, `heading`, `caption`, `text` and `children` on any component. It also checks `accessibilityActions[].label`, `headerSearchBarOptions.placeholder`, `alert` and `window.alert`, `AccessibilityInfo.announceForAccessibility*`, `ToastAndroid.show*`, and `Share.share`'s `message` and `title`. CS-12 and ADR 0102 now claim only these places.
3. **Node.** Loading the plugin as `.ts` needs Node 22.18 or later. ADR 0102 says so. The pin is `devEngines.runtime` 26.13.1 (ADR 0001, read by pnpm and by CI's `setup-node`); there is no `.nvmrc`, and ADR 0001 rejected one. Node 22.14 outside pnpm fails to load the config, as the ADR records.
4. **Narrower exemption.** The smoke block names only the six files that hold literals. `app/_layout.tsx` is linted, with one disable comment on its "Shell" label.
5. **Nits.** `url(#…)` is not a colour. `shadowRadius` and `textShadowRadius` are shadows. `alt=""` passes. A whitespace-only template is treated alike in a child and in a prop. `.js` and `.jsx` files get the rules. Token names as props are left to DS-11, as ADR 0102 notes.

## What the code looks like today

- The tokens package is `@repo/design-tokens` (not `@octoday/…`), and it is empty until DS-11 (`export {}`). So the rule can't check that a value *came from* the package; it checks that a governed style property holds no literal. In the app, a token reaches a style through the Unistyles theme (`theme.colors.text`, `theme.space(2)`), which is a member expression or a call, and passes.
- `apps/admin` does not exist yet.
- `apps/mobile/src` is FND-05's smoke shell: `src/smoke/**` (a throwaway report screen), `src/unistyles.ts` (a throwaway palette, "replaced in FE-01"), and `src/app/_layout.tsx` (a "Shell" tab label). It breaks both rules many times over (hex colours in the palette, `fontSize: 24`, `gap: 12`, "Native smoke build", `accessibilityLabel="App icon"`). `src/app/index.tsx` and `src/app/+html.tsx` pass both rules.
- i18n isn't set up in the app yet (FE-01), so there is no `t()` to move the smoke shell's copy to.

## The two rules

### `repo/tokens-only-styles`

Reports a literal value on a **governed style property**, wherever that property is written in an object literal or as a JSX attribute: in `StyleSheet.create`, in a plain style object (`const imageStyle = { borderRadius: 10 }`), in an inline `style={{ … }}`, in `useAnimatedStyle`. A literal inside a conditional or logical expression counts (`paddingTop: isWeb ? 72 : 16` reports 72 and 16).

| Kind | Governed properties | Allowed literals |
|---|---|---|
| Colour | any name ending in `color`/`Color` (`color`, `backgroundColor`, `tintColor`, `borderTopColor`, `shadowColor`, `textDecorationColor`, …), plus SVG `stroke` and `fill` | `'transparent'`, `'currentColor'`, `'none'` |
| Spacing | `padding*`, `margin*`, `gap`, `rowGap`, `columnGap` | `0`, `'auto'` |
| Radius | any name ending in `Radius` | `0` |
| Typography | `fontSize`, `lineHeight`, `letterSpacing`, `fontFamily`, `fontWeight` | `0` for `letterSpacing` |
| Shadow | `boxShadow` | `'none'` |

Also reported anywhere in the file, whatever the property: a string literal that *is* a colour (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb(…)`, `rgba(…)`, `hsl(…)`, `hsla(…)`), and a string passed to `PlatformColor(…)` or `DynamicColorIOS(…)`. Those belong in `@repo/design-tokens`.

Not governed, on purpose: `width`, `height`, `flex`, `opacity`, `zIndex`, `borderWidth`, percentages for layout, icon `size` props, animation durations. Spec §12 and roadmap §7 name colours, spacing, radii and font sizes; widths and flex are layout, and motion is DS-03's to tokenise first (see "Not covered").

Messages, one per kind, each naming the value, for example:

> Raw colour `'#3355D0'` in `backgroundColor`. Take colours from `@repo/design-tokens` through the Unistyles theme (`theme.colors.*`). Roadmap §7, CS-12.

> Raw spacing `16` in `padding`. Take spacing from `@repo/design-tokens` through the Unistyles theme. Roadmap §7, CS-12.

### `repo/i18n-only-text`

Reports static text that reaches the user without going through i18n:

1. **JSX text** with any non-whitespace character: `<Text>Native smoke build</Text>`, `<Label>Shell</Label>`, a lone `✓` or `:`. Whitespace-only text between tags passes.
2. **A string or template literal as a JSX child** with any non-whitespace static part: `{'Done'}`, `` {`${n} of ${total}`} ``. `{' '}` passes; `` {`${a}${b}`} `` passes (no static text).
3. **A text-bearing JSX attribute** holding such a literal: `accessibilityLabel`, `accessibilityHint`, `aria-label`, `aria-valuetext`, `aria-placeholder`, `aria-roledescription`, `placeholder`, `title`, `label`, `alt`, and `accessibilityValue={{ text: … }}`.
4. **Navigation and alert text:** a literal `title`, `headerTitle`, `headerBackTitle`, `tabBarLabel` or `tabBarAccessibilityLabel` inside an `options={{ … }}` object (or `navigation.setOptions({ … })`), and literal arguments to `Alert.alert` / `Alert.prompt`.

Literals inside a conditional or logical expression in those positions count. `t('key')`, `<Trans i18nKey="…" />`, numbers and identifiers pass.

Message:

> Literal text `'Native smoke build'` reaches the user. Put it in the i18n catalogue and render `t('…')`. Roadmap §7, L10N-01, CS-12.

### The escape hatch

`// eslint-disable-next-line repo/<rule> -- <reason>`. `reportUnusedDisableDirectives` is already `error`, so a stale disable fails lint. The rules have no option to allow a property or a string; one-off exceptions are visible in the diff.

## Where the rules apply

Root `eslint.config.js`, one new block after the purity zones:

- **On:** `apps/mobile/src/**/*.{ts,tsx}` and `apps/admin/src/**/*.{ts,tsx}` (D5).
- **Off:** `**/*.test.{ts,tsx}` (tests render and query literal text), and the FND-05 smoke shell, named file by file: `apps/mobile/src/smoke/**`, `apps/mobile/src/unistyles.ts`, `apps/mobile/src/app/_layout.tsx`, with a comment that FE-01 removes the exemption when it replaces the shell (D2).
- `packages/design-tokens` is never linted by these rules: hex values live there by design.

## Decisions for the PM to confirm

- **D1. Local rules, no plugin from npm.** `eslint-plugin-react-native` (`no-color-literals`, `no-raw-text`), `eslint-plugin-i18next` (`no-literal-string`) and `eslint-plugin-react` (`jsx-no-literals`) each cover part of this. None is installed, each needs the lockfile, and none knows the accessibility and navigation props, the governed spacing and radius properties, or can point at `@repo/design-tokens` in its message. Two rules of about 150 lines each, with tests, are cheaper than three dependencies and their upgrade path. Recorded as **ADR 0102**.
- **D2. The smoke shell is exempt by name until FE-01.** It can't be fixed here: there are no tokens (DS-11) and no i18n setup (FE-01) to move its values to, and FE-01 deletes it. The alternative, a disable comment on each of about 40 lines, buries the shell in noise for code that is about to go. The exemption lists three paths, not a folder pattern, so a new screen is covered from its first line.
- **D3. `fontWeight` and `fontFamily` are governed.** The ticket names font names; a weight is part of the same typography token (`type.headline`), and DS-03's token set is expected to carry it. If DS-03 leaves weight out of the tokens, drop it from the list in DS-11.
- **D4. JSX text is strict: any non-whitespace character**, punctuation and symbols included (`✓`, `:`, `…`). Word order and punctuation change between languages (a colon before a value, an ellipsis), and a symbol is read aloud by the screen reader, so it needs a label from i18n anyway.
- **D5. The admin console gets both rules,** by glob, now. L10N-01 says "every UI string", and the admin console is React too. The glob matches nothing until the admin console exists; the config test proves the rules are on for an admin path. If the PM rules that the admin console stays English-only literals, I drop its glob.
- **D6. FE-01's done-when line "lint rejects literal strings and raw style values"** is delivered here. Proposed for the PM's fold-in: FE-01's line becomes "the smoke shell's lint exemption is removed and lint stays green".

## Not covered (stated in the ADR, not proposed as tickets)

- Text that reaches JSX through a variable or an array (`const items = ['one', 'two']`, then `{item}`). Following data flow needs type information and gives false positives; review catches it (CS-12 stays a review rule for that case).
- Durations and easing (motion tokens), icon sizes, `borderWidth`. Add to the governed list when DS-11 exports those tokens.
- Strings in non-UI code (log lines, analytics event names, error codes). They are not user-visible.

## Files

- Create `packages/config/eslint-plugin/index.js`: the plugin object (`meta`, `rules`).
- Create `packages/config/eslint-plugin/tokens-only-styles.js` and `packages/config/eslint-plugin/i18n-only-text.js`. JavaScript with JSDoc types, like `packages/config/eslint.js`, so ESLint loads them without a build step and `tsc` checks them through `checkJs` from the tests' imports. (If `tsc` can't type them usefully, TypeScript run as source, which Node 26 loads, is the fallback.)
- Modify `packages/config/package.json`: export `./eslint-plugin`. No dependency change.
- Modify `packages/config/tsconfig.json` only if the plugin needs to be in `include` for type checking.
- Create `packages/config/tests/tokens-only-styles.test.ts` and `packages/config/tests/i18n-only-text.test.ts`: `RuleTester` cases, valid and invalid, with the exact messages.
- Create `packages/config/tests/app-lint-config.test.ts`: `calculateConfigForFile` proves which paths have the rules on and off.
- Modify `eslint.config.js`: the new block.
- Create `docs/adr/0102-local-lint-rules-for-tokens-and-i18n.md`.
- Modify `docs/coding-standards.md`: CS-1 lists the two rules among what lint enforces and drops "Not enforced by lint yet"; CS-12 says lint enforces it except text reached through a variable (CS-10: the rule changes every place that states it). Roadmap, register and traceability are left to the fold-in.

## Order of work

### Task 1: `tokens-only-styles`, test-first

- [ ] Write `tokens-only-styles.test.ts` with `RuleTester` (Vitest's `describe`/`it` assigned to `RuleTester.describe`/`it`/`itOnly`, parser `tseslint.parser`, JSX on). Invalid cases, one per kind and position: a hex in `StyleSheet.create`, `rgba()` in `boxShadow`, `16` in `padding`, `-4` in `marginTop`, `10` in `borderRadius` in a plain object, `24` in `fontSize`, `'Inter-Bold'` in `fontFamily`, `'700'` in `fontWeight`, both branches of a ternary in `paddingTop`, a `#fff` JSX attribute on `<Circle stroke>`, `tintColor="#000"`, `PlatformColor('label')`, a hex string in an unrelated variable. Valid cases: `theme.colors.text`, `theme.space(2)`, `runtime.insets.top`, `0` padding, `'transparent'`, `flex: 1`, `width: 48`, `opacity: 0.6`, `'100%'` width, a non-colour string like `'#hashtag'`.
- [ ] Run it: red (module missing).
- [ ] Write the rule. Run: green.
- [ ] Commit: `feat(config): tokens-only-styles lint rule (ENG-09)`.

### Task 2: `i18n-only-text`, test-first

- [ ] Write `i18n-only-text.test.ts`. Invalid: JSX text, `✓` alone, `{'Done'}`, a template child with static text, each listed attribute with a literal, `accessibilityValue={{ text: 'x' }}`, a ternary with a literal branch, `options={{ title: 'Home' }}`, `navigation.setOptions({ headerTitle: 'x' })`, `Alert.alert('Title', 'Body')`. Valid: `{t('home.title')}`, `accessibilityLabel={t('a.b')}`, `{count}`, `{' '}`, whitespace between tags, `` {`${a}${b}`} ``, `<Trans i18nKey="a.b" />`, `testID="x"`, `nativeID`, `lang="en"`, `name="index"`, `sf="checklist"`, `contentFit="cover"`.
- [ ] Red, write the rule, green.
- [ ] Commit: `feat(config): i18n-only-text lint rule (ENG-09)`.

### Task 3: wire the rules to the app

- [ ] Write `app-lint-config.test.ts`: for `apps/mobile/src/app/index.tsx`, a new path `apps/mobile/src/features/home/home-screen.tsx`, and `apps/admin/src/app.tsx`, both rules are `error` (severity 2); for `apps/mobile/src/smoke/checks.ts`, `apps/mobile/src/unistyles.ts`, `apps/mobile/src/app/_layout.tsx`, `apps/mobile/src/smoke/results-list.test.tsx` and `packages/design-tokens/src/index.ts`, they are off. Red.
- [ ] Export `./eslint-plugin` from `@repo/config`, add the block to `eslint.config.js`. Green.
- [ ] `pnpm lint`: green on today's tree.
- [ ] **Negative control (CS-30):** add `apps/mobile/src/app/seeded.tsx` with one violation of each kind (a hex colour, a raw padding, a raw `fontSize`, a JSX text literal, a literal `accessibilityLabel`), run `pnpm verify`, keep the red output for the pull request and the report, delete the file.
- [ ] Commit: `chore(lint): tokens-only styles and i18n-only text in the app (ENG-09)`.

### Task 4: the record

- [ ] Write ADR 0102 (D1 to D5, the not-covered list, revisit when DS-11 exports motion and icon-size tokens).
- [ ] Update CS-1 and CS-12.
- [ ] Commit: `docs(adr): 0102 local lint rules for tokens and i18n (ENG-09)`.

### Task 5: verify and report

- [ ] `pnpm verify` green. Re-read the whole diff.
- [ ] Open the pull request (`Closes #131`) with the seeded red run, and report to the PM.

## How each done-when line is proven

| Done when | Evidence |
|---|---|
| `pnpm verify` runs the rules | `app-lint-config.test.ts` (rules are `error` on app paths); `pnpm verify` output; the seeded run fails inside `pnpm verify`'s lint step |
| A seeded violation of each kind fails with a clear message | `RuleTester` invalid cases assert each exact message; the seeded file's `pnpm verify` output in the pull request |
| Today's code passes, or each violation is fixed or listed | `pnpm lint` green; the smoke shell's exemption lists its three paths in `eslint.config.js` and the report, each removed by FE-01 |

## Edge cases walked

- **Empty / whitespace:** whitespace-only JSX text and `{' '}` pass; empty string `''` as a label is reported (an empty label is a bug the screen reader exposes).
- **Duplicate and retry, concurrency, time zone, DST, offline, slow:** not applicable, lint is static.
- **Largest text, screen reader:** the rule makes accessibility labels and hints go through i18n, which is what lets the pseudo-locale (L10N-02) find an untranslated label.
- **Reduce Motion:** not applicable; motion tokens are not covered (stated).
- **False positives:** a non-style object with a governed key (`{ color: 'red' }` in a chart config) is reported. That's intended in app code; the escape hatch is a disable comment with a reason.
- **Performance:** both rules are syntax-only, no type information, so `pnpm lint` time barely moves. I'll measure before and after.

## CI out of memory (after the review fixes)

CI's `verify` failed on `5ee59b5` and `900e9c2`: ESLint ran out of heap (~2 GB on the runner) during `pnpm lint`. Locally, `NODE_OPTIONS=--max-old-space-size=2048 pnpm lint` reproduced it. Ignoring all of `packages/config` made it pass; ignoring only its tests or only the plugin did not, because type-aware lint builds the package's whole TypeScript program. The cause was `import tseslint from 'typescript-eslint'` in `tests/rule-tester.ts`, which pulls typescript-eslint's types, and TypeScript's own, into that program. The helper now loads the parser with `createRequire`, without its types, and lint passes under the same 2 GB cap.

Main itself has little headroom: lint without `packages/config` still runs out at 1.9 GB. Proposed as its own ticket.

**Measured** with the smallest `--max-old-space-size` at which `eslint . --max-warnings 0` passes, searched to about 25 MB on the pinned Node 26.13.1. Peak RSS under an 8 GB heap varied with GC timing, so it isn't used here.

| Tree | Passes at | Fails at | `packages/config` program |
|---|---|---|---|
| main `1795745` | 2025 MB | 2000 MB | 213 files, no `typescript.d.ts` |
| before, `900e9c2` | 2075 MB | 2050 MB | 350 files, with `typescript.d.ts` |
| after, `1ee09e1` | 2050 MB | 2025 MB | 226 files, no `typescript.d.ts` |

CI's heap tops out near 2048 MB (its OOM line reads 2030.3 of 2047.6 MB), so `900e9c2` was over it and `1ee09e1` fits; CI's `verify` passed on `1ee09e1` (run 48701613675). The 25 MB that remains above main is the two rules and their tests, which is legitimate. The margin under CI's ceiling is small on main too, which is the proposed lint-headroom ticket. `tests/program-size.test.ts` guards the cause: it fails if the compiler's own types enter the package's program, and it failed with the old import before passing with the fix.

## Lint heap headroom (stopgap until ENG-11, #139)

At the PM's request, the root `lint` script runs ESLint as `node --max-old-space-size=4096 node_modules/eslint/bin/eslint.js . --max-warnings 0`, because 2050 MB needed against CI's ~2048 MB was luck, not headroom. `ci.yml` is untouched. Evidence:

- **The flag takes effect.** Under `NODE_OPTIONS=--max-old-space-size=1800`, plain `eslint .` runs out of memory and `pnpm lint` passes. The heap limit with the flag reads 4192 MB.
- **Headroom:** about 2 GB above the 2050 MB lint needs.
- **The guard still holds:** `tests/program-size.test.ts` passes, and `pnpm verify` is green.

ADR 0102 decision 7 records it, and ENG-11 removes the flag.

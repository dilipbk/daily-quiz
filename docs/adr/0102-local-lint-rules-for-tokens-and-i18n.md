# 0102. Local lint rules keep styles to tokens and text to i18n

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Amended** | 2026-12-12, ENG-11 (pull request 154): decision 7's 4096 MB lint heap is kept, no longer a stopgap. Lint needs about 2.2 GB of heap, so the flag leaves about 1.8 GB of headroom. 2026-12-15, FE-02a (pull request 176): a third rule, `repo/no-motion-in-stylesheet`, keeps CSS animation and transition properties out of Unistyles styles, which Reanimated can't see. |
| **Ticket** | `ENG-09` |
| **Requirements** | Roadmap §7 (Architecture and reuse), L10N-01, A11Y-01; ADRs 0001, 0033, 0044, 0070; `docs/coding-standards.md` CS-12 |

## Context

Roadmap §7 says colours, spacing, radii and font sizes come from tokens, user-facing text comes from i18n, and "lint enforces both". ADRs 0033 and 0044 repeat it. Until this ticket no rule did, so CS-12 was checked by eye.

The facts on 2026-12-11:

- The tokens package is `@repo/design-tokens`, and it is empty until DS-11 exports DS-03's token set. A rule can't check that a value came from it, only that a style holds no literal.
- In the app a token reaches a style through the Unistyles theme (`theme.colors.text`, `theme.space(2)`), which is a member expression or a call. A literal is the thing to refuse.
- The plugins that cover parts of this are `eslint-plugin-react-native` (`no-color-literals`, `no-raw-text`), `eslint-plugin-i18next` (`no-literal-string`) and `eslint-plugin-react` (`jsx-no-literals`). None is installed. BE-02 holds `pnpm-lock.yaml`.
- `apps/mobile/src` is still FND-05's smoke shell. It has hard-coded colours, sizes and English copy, and there are no tokens or i18n setup to move them to yet. FE-01 replaces it.
- `apps/admin` doesn't exist. CMS-01 builds it on React Admin's stock layout, whose MUI theme and `sx` spacing numbers are its own styling system.

## Decision

Two local ESLint rules live in `@repo/config/eslint-plugin`, registered as `repo`. The root `eslint.config.js` turns them on, and `pnpm verify` runs them with no warnings allowed. Both rules read syntax only: they see a literal where it is written, not where a variable carries it.

1. **`repo/tokens-only-styles`** reports a literal on a governed style property, written in any object literal or JSX attribute.
   - **The governed properties:**
     - colour: any name ending in `color`, plus `stroke` and `fill`
     - spacing: `padding*`, `margin*`, `gap`, `rowGap` and `columnGap`
     - radius: any name ending in `Radius`, except the shadow ones
     - typography: `fontSize`, `lineHeight`, `letterSpacing`, `fontFamily` and `fontWeight`
     - shadow: `boxShadow`, `shadowRadius` and `textShadowRadius`
   - **What it looks into:** both branches of a condition, both sides of `??`, `||`, `&&`, `+` and `-`, each branch of a `Platform.select`, and the fixed parts of a template. So `theme.colors.text + '80'`, `theme.space(2) + 4` and `` `${family}-Bold` `` are reported.
   - **What it allows:** `0` on spacing, radius and `letterSpacing`; `'auto'` on spacing; `'transparent'`, `'currentColor'`, `'none'` and SVG paint servers (`url(#…)`) on colours; `'none'` on shadows.
   - **Colours anywhere:** it also reports a colour literal anywhere in the file (`#rgb` to `#rrggbbaa`, `rgb()`, `hsl()`), a template that builds one (`` `#${hex}` ``, `` `rgba(0, 0, 0, ${o})` ``), and any `PlatformColor(…)` or `DynamicColorIOS(…)` call.
   - **Not governed:** layout values (`width`, `height`, `flex`, `opacity`, `zIndex`, `borderWidth`).
2. **`repo/i18n-only-text`** reports a string or template literal in these places. For `'Score: ' + n`, the literal side is reported.
   - **JSX text** with any non-whitespace character, symbols and punctuation included.
   - **A JSX child.**
   - **These props, on any component:** `accessibilityLabel`, `accessibilityHint`, `aria-label`, `aria-valuetext`, `aria-placeholder`, `aria-roledescription`, `placeholder`, `title`, `subtitle`, `label`, `description`, `message`, `heading`, `caption`, `text`, `children` and `alt`. It also reads `accessibilityValue.text` and each `accessibilityActions[].label`.
   - **Navigation:** `title`, `headerTitle`, `headerBackTitle`, `tabBarLabel`, `tabBarAccessibilityLabel` and `headerSearchBarOptions.placeholder`, in `options`, `screenOptions` or `setOptions`.
   - **Calls:** the text arguments of `alert`, `window.alert`, `Alert.alert` and `Alert.prompt` (and their buttons' `text`), `AccessibilityInfo.announceForAccessibility` and `announceForAccessibilityWithOptions`, `ToastAndroid.show`, `showWithGravity` and `showWithGravityAndOffset`, and the `message` and `title` of `Share.share`.
   - **Exceptions:** a template whose fixed parts are only whitespace (`` `${a} ${b}` ``) passes, the same in a child and in a prop. An empty `alt=""` passes, because it marks an image as decorative. Any other empty string in a text prop is reported.
3. **Where they apply:**
   - Both rules apply to `apps/mobile/src/**/*.{ts,tsx,js,jsx}`.
   - `apps/admin/src` gets only the i18n rule, because L10N-01 says every UI string. How the admin console is styled is CMS-01's decision, so the tokens rule stays off there.
   - Test files are exempt, because they render and query literal text.
4. **The FND-05 smoke shell is exempt file by file.** Only the six files that hold literals are named: `apps/mobile/src/smoke/checks.ts`, `render-strip.tsx`, `results-list.tsx`, `skia-swatch.tsx` and `smoke-screen.tsx`, and `apps/mobile/src/unistyles.ts`.
   - The shell's other files are linted, and so is any new file under `smoke/`.
   - The shell's `app/_layout.tsx` is linted too. Its one literal, the "Shell" tab label, carries a disable comment that gives the reason.
   - FE-01 replaces the shell, deletes the exemption block and removes the comment.
5. A one-off exception is a disable comment with a reason: `// eslint-disable-next-line repo/<rule> -- <why>`. The rules take no options, and `reportUnusedDisableDirectives` already fails a stale disable.
6. **The plugin is TypeScript, run as source**, like the rest of the workspace. Node strips its types when ESLint loads `eslint.config.js`, which needs **Node 22.18 or later**, where type stripping is on by default.
   - The workspace pins Node 26.13.1 in `devEngines.runtime` (ADR 0001). pnpm runs every script on that version, and CI's `setup-node` reads the same field, so `pnpm lint` and `pnpm verify` always meet the requirement.
   - Outside pnpm, ESLint stops with an error before linting anything. That covers a bare `npx eslint` on a machine's own older Node, or an editor's ESLint server on an older bundled Node. On 2026-12-11, `node node_modules/eslint/bin/eslint.js` on Node 22.14 failed this way. Run lint through pnpm, or point the editor's ESLint runtime at the pinned Node.

7. **Lint runs with a 4096 MB heap (kept by ENG-11, #139).** The root `lint` script is `node --max-old-space-size=4096 node_modules/eslint/bin/eslint.js . --max-warnings 0`. It runs on the pinned Node, and the flag beats any `NODE_OPTIONS` cap.
   - **Why:** type-aware lint of the whole workspace needs 2025 MB of heap on main and 2050 MB with these rules. CI's default heap is about 2048 MB (its out-of-memory line read 2030 of 2047 MB), so the margin was luck.
   - **Headroom:** about 2 GB, double what lint needs today. A runner default near 2 GB suggests a machine of about 8 GB, since V8 sizes the heap to a quarter of memory, so the larger heap fits.
   - **Measured by ENG-11 (2026-12-12, macOS, Node 26.13):** lint passes at a 2304 MB heap and runs out at 2048 MB, so it needs about 2.2 GB. At 4096 MB the peak resident set is 2.8 GB, so the flag has about 1.8 GB of heap headroom. Split lint per package or narrow `projectService` only when it needs more than about 3 GB.
   - **Not touched:** `ci.yml`.
   - **Removal:** ENG-11 splits or narrows typed lint so it fits the default again, and removes the flag.

`packages/config/tests` holds the rules' contracts as `RuleTester` cases with their exact messages. A config test reads the real `eslint.config.js` and asserts which paths have each rule on and off.

## Alternatives considered

| Alternative | Why not |
|---|---|
| `eslint-plugin-react-native`, `eslint-plugin-i18next` and `eslint-plugin-react` | Three dependencies while BE-02 holds the lockfile. None knows our accessibility and navigation props, the governed spacing and radius properties, or names `@repo/design-tokens` and the Unistyles theme in its message. Together they would still leave gaps that a local rule would have to fill. |
| `no-restricted-syntax` selectors in `eslint.config.js` | Selectors can't follow a value through a condition, a `+` or a `Platform.select`, can't allow `0` on spacing but not on typography, and give one message per selector. They also can't be tested case by case. |
| The plugin in plain JavaScript with JSDoc | It would load on any Node. But it would be checked more loosely than the rest of the workspace, and every path the team runs lint through (pnpm, CI) is already on the pinned Node. |
| Exempting all of `smoke/**`, or the whole root layout | It would also exempt files that hold no literal, and any new file put there. Naming only the files that hold literals, plus one comment in the layout, keeps the exemption as small as what it exempts. |
| The tokens rule in the admin console too | React Admin styles through its MUI theme, and `sx` takes spacing as theme-unit numbers (`p: 2`). The rule would report the stock layout. CMS-01 decides how the admin console is styled and whether a rule follows. |

## Consequences

- **What lint checks:** CS-12 is checked by lint in exactly the places listed under Decision. Everything else stays a check by eye:
  - text or a style value that arrives through a variable, a function's return or an array (`const items = ['one', 'two']`, then `{item}`)
  - a text prop not on the list
  - text passed to an API not on the list, such as a local notification's `content`
  - an operator other than `+` and `-`

  Following data flow would need type information and give false positives.
- **Token names as props** (`<Box padding="md">`) are not checked, and nothing is reported for them. Whether components take token names, and which, is DS-11's decision. Revisit the rule then.
- **FE-01** must delete the smoke-shell exemption and the layout's disable comment when it replaces the shell. Its roadmap done-when line changes to say so in the fold-in.
- **Not governed yet:** motion (durations, easing), icon sizes and `borderWidth`. Add them to the governed list when DS-11 exports those tokens.
- **False positives:** a non-style object in app code with a governed key (`{ color: 'red' }` in a chart config) is reported, and so is a non-text prop that shares a listed name. In app code that is intended. The fix is a token or a message, or a disable comment that gives the reason.
- **Cost:** both rules are syntax-only, so they add no type-checking cost to `pnpm lint`. Their tests and plugin add about 25 MB to the heap lint needs. `tests/program-size.test.ts` keeps the compiler's own types out of the config package's program, which is what once added 50 MB and broke CI. The 4096 MB heap (decision 7) stays.
- **Revisit:**
  - if DS-11's tokens name a property the governed list misses
  - if CMS-01 adopts a styling approach a rule could check
  - if a maintained plugin covers all of this with messages we can set

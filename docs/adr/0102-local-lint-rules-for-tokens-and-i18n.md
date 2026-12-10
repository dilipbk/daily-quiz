# 0102. Local lint rules keep styles to tokens and text to i18n

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-11 |
| **Ticket** | `ENG-09` |
| **Requirements** | Roadmap §7 (Architecture and reuse), L10N-01, A11Y-01; ADRs 0033, 0044, 0070; `docs/coding-standards.md` CS-12 |

## Context

Roadmap §7 says colours, spacing, radii and font sizes come from tokens, user-facing text comes from i18n, and "lint enforces both". ADRs 0033 and 0044 repeat it. Until this ticket no rule did, so CS-12 was checked by eye.

The facts on 2026-12-11:

- The tokens package is `@repo/design-tokens`, and it is empty until DS-11 exports DS-03's token set. A rule can't check that a value came from it, only that a style holds no literal.
- In the app a token reaches a style through the Unistyles theme (`theme.colors.text`, `theme.space(2)`), which is a member expression or a call. A literal is the thing to refuse.
- The plugins that cover parts of this are `eslint-plugin-react-native` (`no-color-literals`, `no-raw-text`), `eslint-plugin-i18next` (`no-literal-string`) and `eslint-plugin-react` (`jsx-no-literals`). None is installed. BE-02 holds `pnpm-lock.yaml`.
- `apps/mobile/src` is still FND-05's smoke shell. It has hard-coded colours, sizes and English copy, and there are no tokens or i18n setup to move them to yet. FE-01 replaces it.
- `apps/admin` doesn't exist. CMS-01 builds it on React Admin's stock layout, whose MUI theme and `sx` spacing numbers are its own styling system.

## Decision

Two local ESLint rules live in `@repo/config/eslint-plugin`, registered as `repo`. The root `eslint.config.js` turns them on, and `pnpm verify` runs them with no warnings allowed.

1. **`repo/tokens-only-styles`** reports a literal on a governed style property, written in any object literal or JSX attribute and in either branch of a condition or a `Platform.select`. The governed properties are:
   - colour: any name ending in `color`, plus `stroke` and `fill`
   - spacing: `padding*`, `margin*`, `gap`, `rowGap` and `columnGap`
   - radius: any name ending in `Radius`
   - typography: `fontSize`, `lineHeight`, `letterSpacing`, `fontFamily` and `fontWeight`
   - shadow: `boxShadow`

   It allows `0`, `'auto'`, `'transparent'`, `'currentColor'` and `'none'` where they apply. It also reports a colour literal (`#rgb` to `#rrggbbaa`, `rgb()`, `hsl()`) anywhere, and any `PlatformColor(…)` or `DynamicColorIOS(…)` call. Layout values (`width`, `height`, `flex`, `opacity`, `zIndex`, `borderWidth`) are not governed.
2. **`repo/i18n-only-text`** reports static text that reaches the user:
   - JSX text with any non-whitespace character, symbols and punctuation included
   - a string or template literal as a JSX child
   - a literal in a text-bearing attribute: `accessibilityLabel`, `accessibilityHint`, `aria-label`, `aria-valuetext`, `aria-placeholder`, `aria-roledescription`, `placeholder`, `title`, `label`, `alt`, and `accessibilityValue.text`
   - a literal `title`, `headerTitle`, `headerBackTitle`, `tabBarLabel` or `tabBarAccessibilityLabel` in `options`, `screenOptions` or `setOptions`
   - literal text in `Alert.alert` or `Alert.prompt`
3. **Where they apply:**
   - Both rules apply to `apps/mobile/src/**/*.{ts,tsx}`.
   - `apps/admin/src/**/*.{ts,tsx}` gets only the i18n rule, because L10N-01 says every UI string. How the admin console is styled is CMS-01's decision, so the tokens rule stays off there.
   - Test files are exempt, because they render and query literal text.
4. **The FND-05 smoke shell is exempt by name:** `apps/mobile/src/smoke/**`, `apps/mobile/src/unistyles.ts` and `apps/mobile/src/app/_layout.tsx`. FE-01 replaces the shell and deletes the exemption block. Because the exemption names paths, not a folder pattern, a new screen is covered from its first line.
5. A one-off exception is a disable comment with a reason: `// eslint-disable-next-line repo/<rule> -- <why>`. The rules take no options, and `reportUnusedDisableDirectives` already fails a stale disable.

`packages/config/tests` holds the rules' contracts as `RuleTester` cases with their exact messages. A config test reads the real `eslint.config.js` and asserts which paths have each rule on and off.

## Alternatives considered

| Alternative | Why not |
|---|---|
| `eslint-plugin-react-native`, `eslint-plugin-i18next` and `eslint-plugin-react` | Three dependencies while BE-02 holds the lockfile. None knows our accessibility and navigation props, the governed spacing and radius properties, or names `@repo/design-tokens` and the Unistyles theme in its message. Together they would still leave gaps that a local rule would have to fill. |
| `no-restricted-syntax` selectors in `eslint.config.js` | Selectors can't follow a value through a condition or `Platform.select`, can't allow `0` on spacing but not on typography, and give one message per selector. They also can't be tested case by case. |
| Disable comments on each line of the smoke shell | About 40 comments on code FE-01 deletes. Naming three paths in one block, with the ticket that removes it, is easier to see and to remove. |
| The tokens rule in the admin console too | React Admin styles through its MUI theme, and `sx` takes spacing as theme-unit numbers (`p: 2`). The rule would report the stock layout. CMS-01 decides how the admin console is styled and whether a rule follows. |

## Consequences

- CS-12 is enforced by lint, apart from the gaps below. A reviewer no longer checks literals by eye.
- FE-01 must delete the smoke-shell exemption when it replaces the shell. Its roadmap done-when line changes to say so in the fold-in.
- The rules can't see text that reaches JSX through a variable or an array (`const items = ['one', 'two']`, then `{item}`). Following data flow needs type information and gives false positives, so CS-12 stays a review rule for that case.
- Motion (durations, easing), icon sizes and `borderWidth` are not governed. Add them to the governed list when DS-11 exports those tokens.
- A non-style object in app code with a governed key (`{ color: 'red' }` in a chart config) is reported. In app code that is intended. The fix is a token, or a disable comment that gives the reason.
- Both rules are syntax-only, so they add no type-checking cost to `pnpm lint`.
- Revisit if DS-11's tokens name a property the governed list misses, if CMS-01 adopts a styling approach a rule could check, or if a maintained plugin covers all of this with messages we can set.

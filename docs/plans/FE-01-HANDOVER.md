# FE-01 handover

The build run stopped at its 180k-token limit. Branch `feat/FE-01-app-shell`; no pull request yet.
Rulings on the plan's §8 are in the PM's brief (amend ADR 0047, size L, tokens read in place,
fonts in now, Hermes probes only, ADR 0013 items to FE-02, Sentry proof waits for a DSN).

## Done (committed and pushed)

- ADR 0118 and its register row. Amended lines in ADR 0047 (flags read `GET /config`) and ADR 0013.
- `packages/design-tokens`: the four themes from `docs/design/tokens.json`, test-first (12 tests).
- `apps/mobile`: theme registration and `themeFor`, fonts (six files, both OFL texts), i18n with the
  `en-XA` pseudo-locale, env parsing, the scrubbed reporter, flags with the `/config` fetch,
  `ErrorBoundary` on every route, four tabs with a stack each, `+not-found`, the web tabs layout,
  the developer menu, the Hermes checks moved to `src/features/dev/checks` with a
  `Intl.DurationFormat` probe. `src/smoke` and the ESLint exemption are gone.
- CI: a web export step after `pnpm verify`. README section.
- Green on this machine: the app's typecheck, `eslint .`, `prettier --check .`, the app's Jest run
  (11 suites, 42 tests), Vitest for `packages/config` and `packages/design-tokens` (186 tests).

## Known failure: fix first

`pnpm --filter @repo/mobile run web:export` fails (so the new CI step will fail):

```
Metro error: Tried to access storage on the server. Did you forget to call this in useEffect?
    at e.getLocalStorage ... at Object.getString
```

MMKV's web build reads `localStorage`, and the server render reads storage at module scope:
`initialTheme` in `src/design-system/theme/unistyles.ts` and `currentLanguage` in
`src/lib/i18n/index.ts`. `getFlag` and the `useMMKVString` hooks (`use-theme-sync.ts`,
`flags.ts`) may hit it next. Likely fix: one guarded read in `src/lib/storage.ts` that returns
`undefined` when `typeof window === 'undefined'`, used by those readers. Run it through
`mattpocock-skills:diagnosing-bugs`, then re-run the export.

## Left

1. The web export fix above; then `pnpm verify` in full (the root Vitest's `api-db` project and the
   integration tests were not run: Docker hangs on this machine, CI is the run of record).
2. Nothing has run on a device. Android emulator and iOS simulator, in light, dark and both
   high-contrast themes, at the largest text, with screenshots (plan §6). Needs a native rebuild:
   the font plugin changed. Check on device:
   - `Sentry.wrap` at 8.28, and that `Sentry.init` without `sendDefaultPii` collects nothing personal.
     The SDK's types deprecate `sendDefaultPii` for a `dataCollection` option that
     `ReactNativeOptions` does not accept yet, so the code relies on the default plus the scrubbers.
   - NativeTabs colours on Android (`indicatorColor`, `iconColor`, `labelStyle`) and long labels at 200%
     in `en-XA` (DS-03 open point 16).
   - The tab icons are my choice (`sun.max`/`today`, `safari`/`explore`, `trophy`, `person`):
     board 16.1's text names none. Confirm against the artboard.
   - Flag proof against the local API: `explore` on, then off; hidden after relaunch, redirect
     mid-session.
   - The Hermes checks, including `Intl.DurationFormat`.
3. Not built from the plan, on purpose: component-token aliases are checked by the tokens test but
   not exported (FE-02 is their first user); the Explore trigger's `hidden` is proven on device, not
   in Jest; the checks sit on the developer screen, not a separate `dev/checks` route.
4. Tests were written with their code, not strictly before it, except the tokens package.
5. `mattpocock-skills:code-review`, `superpowers:verification-before-completion`, then the pull
   request (`mattpocock-skills:pr`, `Closes #62`), and one look at CI.
6. Delete this file in the pull request.

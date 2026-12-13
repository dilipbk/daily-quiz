# CMS-01. React Admin and Better Auth for the admin console

| | |
|---|---|
| **Ticket** | `CMS-01`. A research note: no product code |
| **Date** | 2026-12-13 |
| **Decision record** | None yet. Feeds the CMS-01 plan; ADR 0068 chose React Admin and `hc` |
| **Read first** | ADR 0068; `apps/api/src/identity/auth.ts`, `src/auth-routes.ts`, `src/http/route.ts` |

## Summary

- **react-admin 5.15.8** (2026-12-07), MIT, React 18 or 19. Needs MUI (5, 6, 7 or 9) plus emotion unless built headless on `ra-core`.
- **EE only:** audit log, RBAC, editable datagrid, history, soft delete. `canAccess`/`getPermissions` in the `authProvider` are open source.
- **A hand-written `dataProvider` is the documented route.** No cursor support. `getList` takes `page`/`perPage`; `total` may be omitted for `pageInfo.hasNextPage`. A cursor can ride in `meta` only by our own convention.
- **Better Auth `admin` plugin** gives roles, ban, `createUser`, `userHasPermission`. A first admin is made server-side with `auth.api.createUser` (no request, so no session check). Email+password needs `account` (credential row with `password`); `verification` is only for verify/reset mail.
- **`signInEmail` returns `token` in the JSON and sets a cookie.** The `bearer` plugin accepts that raw token. Cookie: httpOnly, SameSite=Lax, Secure on https.
- **`hc` would get no types from the registry loop** in `mountEndpoints`.

How researched: versions from `npm view` on 2026-12-13; docs fetched from marmelab.com and hono.dev (summarised by a fetch tool, so wording is paraphrase unless quoted); Better Auth read from the installed 1.7.30 source. Nothing was installed or run. In the lines below, `BA` = `node_modules/.pnpm/better-auth@1.7.30_*/node_modules/better-auth/dist`.

## A. React Admin

- **Version:** `react-admin` 5.15.8, modified 2026-12-07, `dist.unpackedSize` 84535 (npm registry, `npm view react-admin`). Same for `ra-core`, `ra-ui-materialui`.
- **Licence:** MIT. The Readme says "React-admin is licensed under the MIT License" (https://marmelab.com/react-admin/Readme.html). npm `license = MIT` for `react-admin`, `ra-core`, `ra-ui-materialui`.
- **EE only** (private registry, paid): `<EditableDatagrid>`, "an Enterprise Edition component", package `@react-admin/ra-editable-datagrid` (https://marmelab.com/react-admin/EditableDatagrid.html). `ra-rbac`: list/show/edit RBAC needs `@react-admin/ra-rbac` (https://marmelab.com/react-admin/Permissions.html). `ra-audit-log` (`<Timeline>`, `<EventList>`), `ra-history`, `ra-soft-delete` are linked to the EE docs on https://marmelab.com/react-admin/Features.html (the page does not label them; this is inferred from links). The `@react-admin/*` packages return 404 on public npm, consistent with a private registry. Our audit log therefore must be our own table and list, as roadmap §7 implies.
- **React:** peer `^18.0.0 || ^19.0.0` (npm). Also peers `react-router` 6.28+/7.1+, `react-hook-form ^7.72`, `@tanstack/react-query ^5.83`.
- **UI kit:** `react-admin` depends on `@mui/material ^5.16.12 || ^6 || ^7 || ^9`, `@mui/icons-material` likewise, `@emotion/react` and `@emotion/styled ^11.14` (npm `dependencies`). `@mui/material` latest is 9.6.0.
- **Headless:** "the core of react-admin is a headless library called ra-core, which primarily consists of hooks", so an app can be built "without relying on the Material UI components" (https://marmelab.com/react-admin/Architecture.html). `ra-core` depends on lodash, date-fns, etc., not MUI (npm). Not verified: how much of the stock list/form UI one would rewrite.
- **Bundler and bundle size:** not verified. The Installation page returned 404 and no page I read recommends a bundler or gives a size. Docs mention Vite only for a sub-path `base` setting (https://marmelab.com/react-admin/Admin.html).

## B. DataProvider and AuthProvider

- **Methods** (all `(resource, params) => Promise`), from https://marmelab.com/react-admin/DataProviderWriting.html: `getList({pagination:{page,perPage}, sort:{field,order}, filter, meta?, signal?}) -> {data, total?, pageInfo?, meta?}`; `getOne({id})`; `getMany({ids})`; `getManyReference({target,id,pagination,sort,filter})`; `create({data})`; `update({id,data,previousData})`; `updateMany({ids,data})`; `delete({id,previousData?})`; `deleteMany({ids})`. Each also takes `meta?`. The page names the delete method `_delete` in its interface block and `delete` in its list.
- **Custom provider is documented:** "you'll have to write your own Data Provider", "usually takes only a couple of hours" (same page).
- **Pagination:** the inputs are `page` and `perPage` only. `total` is optional; instead return `pageInfo: {hasNextPage?, hasPreviousPage?}` and `<Pagination>` handles it. The page does not mention cursors or keysets. `meta` is passed through but "react-admin core components never set the query `meta`", so a cursor held in `meta` is our own convention, not a feature. Not verified: how `<Pagination>` behaves when jumping to page N with a keyset-only API; the likely fit is next/previous only.
- **AuthProvider** (https://marmelab.com/react-admin/Authentication.html): `login(params)`, `logout()`, `checkAuth(params)`, `checkError(error)`, `getIdentity()`, optional `canAccess()`. `getPermissions(): Promise<any>` and `canAccess(params): Promise<boolean>` are on https://marmelab.com/react-admin/Permissions.html. Without `canAccess`, all pages are allowed.
- **Credentials:** the docs example wraps `fetchUtils.fetchJson` in an `httpClient` and sets `Authorization: Bearer` from `localStorage`. The page shows no `credentials: 'include'` example, only that `httpClient` can customise "headers, cookies, etc." For a same-origin SPA the browser sends the cookie without options (general fetch behaviour, not from these docs).

## C. Better Auth 1.7.30

**Current config** (`apps/api/src/identity/auth.ts`): `bearer()`, `anonymous()`, drizzle schema `{user, session}` only, `validateSchema: false`, `session.expiresIn` 7 days, `disableSessionRefresh`, `user.additionalFields.playerId` required, `input: false`.

### C1. `admin` plugin (`BA/plugins/admin/`)
- **Options:** `defaultRole` (default `"user"`), `adminRoles` (default `["admin"]`, each must exist in `roles`), `adminUserIds` (always has every permission), `roles`/`ac` (`admin.mjs:12-20`, `has-permission.mjs:4`, `types.d.mts:69`). Default roles `admin` and `user`; statements `user: create, list, set-role, ban, impersonate, delete, set-password, get, update` and `session: list, revoke, delete` (`access/statement.mjs`). `adminRoles` is read only to protect admins from impersonation (`routes.mjs:599`); the permission check uses `roles`.
- **Columns** (`schema.mjs`): user gets `role`, `banned` (default false), `banReason`, `banExpires`; session gets `impersonatedBy`. Our hand-written `auth_users` and `auth_sessions` need them added.
- **Routes** (`routes.mjs`): `/admin/set-role`, `get-user`, `create-user`, `update-user`, `list-users`, `list-user-sessions`, `unban-user`, `ban-user`, `impersonate-user`, `stop-impersonating`, `revoke-user-session`, `revoke-user-sessions`, `remove-user`, `set-user-password`, `has-permission`. Our `SERVED` allowlist in `auth-routes.ts` already hides all of them from HTTP.
- **First admin:** `createUser` reads the session and refuses only `if (!session && (ctx.request || ctx.headers))` (`routes.mjs:~155`). `auth.api.createUser({ body: { email, password, name, role: 'admin', data: {...} } })` with no headers has no request, so it runs with no session. It hashes the password and links a `credential` account in one transaction. Other options: `adminUserIds`, or write the role column directly. Caveat: `playerId` is `notNull`; staff need a player row, or the column must become nullable (pass it in `data`; `input: false` only blocks client input; not run).
- A banned user cannot get a session: `session.create.before` throws `BANNED_USER` (`admin.mjs:33-52`).

### C2. `emailAndPassword`
- `disableSignUp: true` makes `/sign-up/email` answer BAD_REQUEST (`api/routes/sign-up.mjs:145`). Our allowlist already blocks the route.
- `requireEmailVerification` is checked at sign-in only when set (`sign-in.mjs:341`); leaving it off needs no mail. Default min/max password length 8/128 (`context/create-context.mjs:187-188`).
- Hash: node `scrypt` on Node (`crypto/password.mjs:6`).
- **Tables:** `account` with `providerId='credential'`, `accountId=user.id`, `password` (`sign-in.mjs:~318`, `admin routes.mjs:~207`; schema `core/dist/db/get-tables.mjs:198-262`). `verification` exists in the core schema (`get-tables.mjs:59`) and is used for verify-email, reset and similar tokens; not verified whether sign-in alone ever writes it. So `account` is needed now, `verification` only with mail flows. Both need entries in the drizzle `schema` map and a migration.

### C3. Token, cookie, origin
- `signInEmail` creates a session, calls `setSessionCookie`, and returns `{redirect, token: session.token, url, user}` (`sign-in.mjs:355-368`). So both cookie and JSON token.
- `bearer` accepts `Authorization: Bearer <token>` where the token is signed (contains `.`) or raw; a raw one is signed on the fly unless `requireSignature` is set (`plugins/bearer/index.mjs`). It also adds a `set-auth-token` response header. The raw JSON token works with our `bearer()`.
- **Cookie defaults** (`cookies/index.mjs:32-37`): `httpOnly: true`, `sameSite: "lax"`, `secure` when https. A same-origin SPA works with cookies.
- **Origin check** (`api/middlewares/origin-check.mjs:~97-116`): on requests with a `cookie` header the `Origin` (or Referer) must match `trustedOrigins`/baseURL, else `INVALID_ORIGIN`. Same-origin traffic passes if `baseURL` is the public origin; not run.

### C4. Sessions and 2FA
- Lifetime is global `session.expiresIn`. Per sign-in, only `rememberMe: false` is built in, which gives a 1-day DB expiry (`db/internal-adapter.mjs:~338`). A staff-only length would need a `databaseHooks.session.create.before` override of `expiresAt`: hook exists (used by `admin.mjs`); overriding not verified.
- 2FA: plugin `twoFactor` (`BA/plugins/two-factor/`). It adds `user.twoFactorEnabled` and a `twoFactor` table (`secret`, `backupCodes`); TOTP and OTP. Not a deep dive.

### C5. Permission check
- `auth.api.userHasPermission({ body: { userId | role, permissions: { user: ['list'] } } })` (`routes.mjs:870-910`): with no request/headers it needs `userId` or `role`; with a session it uses the session's user. Returns `{error, success}`. The pure helper `hasPermission` (`has-permission.mjs`) is internal.

## D. Hono

- **Static SPA:** `serveStatic` from `@hono/node-server/serve-static`; `root` is relative to `process.cwd()` (https://hono.dev/docs/getting-started/nodejs). The docs page says nothing about an SPA fallback. In `@hono/node-server` 2.1.11 the options include `path`, `index`, `rewriteRequestPath`, `onNotFound` (`dist/serve-static.d.mts:6-15`); a `path` serves one fixed file (`serve-static.mjs:72,87`), so `app.get('/admin/*', serveStatic({root}))` then `app.get('/admin/*', serveStatic({path: 'dist/index.html'}))` is the likely fallback. Not run.
- **`hc`:** export `AppType = typeof app` or of a route, and "chain the handlers so that the types are always inferred" (https://hono.dev/docs/guides/rpc). The page does not say what happens without chaining.
- **Here: no types.** `mountEndpoints` (`apps/api/src/http/route.ts:56-122`) takes `app: Hono<ApiEnv>` and calls `app.on(endpoint.method, endpoint.path, ...)` in a loop with runtime strings and discards the return. `Hono`'s schema type `S` defaults to `{}` (`hono/dist/types/hono-base.d.ts:68`); `createApp` returns `Hono<ApiEnv>` (`app.ts:73,87`). `hc<AppType>` would see an empty schema. This is inferred from signatures, not compiled. ADR 0041 already has a registry-driven validating client in `packages/contracts`; for `/admin/*` the options are to reuse that client or to chain a typed sub-app for admin routes.

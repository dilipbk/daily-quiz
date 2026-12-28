# Provisioning the API's database

How to prepare a Postgres database for the API: once per environment, by hand, by whoever holds its owner credentials. The reasons are in ADR 0092 (the two roles), ADR 0080 (migrations) and ADR 0094 (the limiter's key).

The database tests need none of this. They build their own database, with throwaway passwords, on every run (ADR 0098).

## Locally

`docker compose -f apps/api/compose.yaml up --build` does all of this for you. On an empty database it creates a non-superuser owner role, `app_owner`, and the `app` database it owns, runs `bootstrap.sql`, and gives `app_api` a password. `migrate` then connects as `app_owner`, and both API instances, `api` and `api-b`, as `app_api` with one `RATE_LIMIT_HASH_KEY`. Its passwords are local throwaways, written only in `compose.yaml`, and its key is a throwaway too: never reuse any of them anywhere else. The smoke script (`pnpm --filter @repo/api smoke`) runs on this setup.

Compose publishes Postgres on loopback only, at a port Docker picks (`docker compose -f apps/api/compose.yaml port postgres 5432` prints it; set `POSTGRES_HOST_PORT` to fix one). To seed it, with the stack up, read `app_api`'s connection string from compose rather than pasting it, point it at the published port and run the seed from the repository root:

```bash
export DATABASE_URL="$(docker compose -f apps/api/compose.yaml config --format json \
  | node -e 'const url = new URL(JSON.parse(require("fs").readFileSync(0, "utf8")).services.api.environment.DATABASE_URL); url.host = process.argv[1]; console.log(url.href)' \
    "$(docker compose -f apps/api/compose.yaml port postgres 5432)")"
export ADMIN_DATABASE_URL="$(node -e 'const url = new URL(process.argv[1]); url.username = "app_admin"; url.password = "app-admin-local-only"; console.log(url.href)' "$DATABASE_URL")"
pnpm --filter @repo/api seed
pnpm --filter @repo/api staff add <your-handle> --role admin
```

The seed publishes the example content as the admin role (ADR 0111), so it needs both URLs. Against a Postgres on the default port, the two values in `.env.example` work as they are once the passwords are set. `staff add` asks for a password of 12 characters or more and makes the first member of staff, who can then sign in at `POST /admin/session`.

## What an environment ends up with

| Thing                 | What it is                                                                  | Who uses it                                                                       |
| --------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| The owner role        | The database's owner. On Neon, the role the project was created with.       | `migrate`, through `MIGRATION_DATABASE_URL`                                       |
| `app_runtime`         | A role nobody logs in as. Migrations grant table rights to it.              | Nobody directly                                                                   |
| `app_api`             | A login role, a member of `app_runtime`. It cannot change the schema.       | The API, through `DATABASE_URL`                                                   |
| `app_admin_runtime`   | A role nobody logs in as. It holds what only staff may do: publish, retire. | Nobody directly                                                                   |
| `app_admin`           | A login role, a member of `app_admin_runtime`. It cannot change the schema. | The admin endpoints, the seed and the staff command, through `ADMIN_DATABASE_URL` |
| `RATE_LIMIT_HASH_KEY` | 32 random bytes. The limiter hashes every key with it before it writes one. | The API, the same value on every machine                                          |
| `AUTH_SECRET`         | 32 random bytes. Sessions are signed with it.                               | The API, the same value on every machine                                          |

## Steps, in order

1. **Create the two roles.** Connect as the owner with `psql` and run `bootstrap.sql`:

   ```bash
   psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/db/bootstrap.sql
   ```

   It is safe to run again. On Neon, run it as SQL (with `psql` or the SQL editor). Never create these roles in Neon's console, API or CLI: a role made there is given `neon_superuser`, and the API refuses to start as one.

2. **Give `app_api` a password.** In the same `psql` session:

   ```
   \password app_api
   ```

   `psql` asks for it twice and sends only its hash, so it reaches no history file and no log. Use a long random one from the password manager. It never goes in a file, a commit or a chat.

3. **Check the role.** This must return one row of `f` values:

   ```sql
   SELECT rolsuper, rolcreaterole, rolcreatedb, rolbypassrls,
          has_database_privilege('app_api', current_database(), 'CREATE') AS can_create
   FROM pg_roles WHERE rolname = 'app_api';
   ```

4. **Set the secrets** in the platform's secret store, never in a file:
   - `MIGRATION_DATABASE_URL`: the owner's connection string. Neon's direct endpoint, not the pooler, with `sslmode=verify-full` (ADR 0080).
   - `DATABASE_URL`: `app_api`'s connection string, also on the direct endpoint. The API sets its timeouts and time zone when it connects, which the pooler does not pass on. Whether the pooled endpoint can be made to work is FND-07b's to test, not to assume.
   - `RATE_LIMIT_HASH_KEY`: make one with `openssl rand -base64 32 | tr '+/' '-_' | tr -d '='`.
   - `AUTH_SECRET`: another, made the same way.
   - `ADMIN_DATABASE_URL`: `app_admin`'s connection string, on the direct endpoint, after `\password app_admin` as in step 2. `ADMIN_ORIGIN`: the origin the API is reached at, such as `https://api.example.com`. Leave both unset and the admin console is off (ADR 0111).

5. **Deploy.** The release runs `migrate` as the owner before any machine starts. The migrations grant `app_runtime` its rights, so step 1 must come first: without the roles the first migration fails, and nothing is half-applied.

6. **Read the API's first log lines.** It checks its own role when it starts. If `DATABASE_URL` names a role that can change the schema, it exits and says so; fix the URL, not the check.

## Later

- **Rotate `app_api`'s password:** `\password app_api` as the owner, update `DATABASE_URL`, deploy. Machines still running hold their open connections until they restart.
- **Dump the database:** `pnpm --filter @repo/api db:dump --file=/absolute/path/outside/the/repo/app.sql <other pg_dump arguments>`. Connection settings are `pg_dump`'s own (`PGHOST`, `PGUSER`, `PGDATABASE`, a service file or a `.pgpass`). It is `pg_dump` with `--exclude-table-data=public.rate_limit_windows` put first, whatever `search_path` the session has: the table is unlogged, but a dump still copies its rows, and they are pseudonymised personal data that never go into a dump (ADR 0092, decision 6; ADR 0105). A leading `--` is dropped, so `db:dump -- <arguments>` works too. Write the file to an absolute path outside the repository: a dump holds personal data, and a relative path lands in `apps/api`. Any backup job made later must run this command, or pass the same flag itself, with a `pg_dump` at least as new as the server. Plain `pg_dump` copies the rows.
- **The rate limiter's idle rows:** no timer sweeps them. Ended windows are deleted as requests arrive. While the API is idle they stay until Neon scales the compute to zero, which is expected to empty the unlogged table: FND-07b must prove that on staging (ADR 0092, decision 6; ADR 0094; ADR 0105).
- **Expired auth and staff sessions:** no job deletes them. A sign-in deletes up to 100 from its table, unless a sweep is already running, and its answer doesn't wait (ADR 0141). A log line `sign-in sweep failed` names the SQLSTATE; no sign-in fails with it.
- **Rotate `RATE_LIMIT_HASH_KEY`:** set the new value and deploy. Every rate-limit count starts again once. Nothing else is lost.
- **Rotate `AUTH_SECRET`:** set the new value and deploy. Nobody is signed out: a session is found by its token, and the secret only signs it in transit.
- **End every session:** `DELETE FROM auth_sessions`, as the owner. Each device starts a new one from its secret on its next request. A dump holds no session row, so a restore does the same.
- **A Neon branch for a pull request:** a branch made from a protected branch gets new role passwords, so read its connection strings from Neon each time and never reuse the parent's.
- **Staff (ADR 0111):** `pnpm --filter @repo/api staff add <handle> --role reviewer|admin`, `staff password <handle>` and `staff disable <handle>`, with `ADMIN_DATABASE_URL` set. Each asks for the password on the terminal, ends that member's open sessions and is written to `admin_audit_log`. A handle is never deleted: a publication names it for good.
- **An environment made before CMS-01:** run `bootstrap.sql` again (step 1) before deploying, or the migration that grants `app_admin_runtime` its rights fails and nothing is applied.
- **A new table:** its migration grants `app_runtime` what the table's data-map entry lists. No step here changes.

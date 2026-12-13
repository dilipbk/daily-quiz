// What the global setup hands each database test file, kept apart from the setup itself so a test
// worker that needs only these names does not load testcontainers and the migrator (D5, BE-02).

/** The image compose.yaml pins, digest and all: a test fails if the two drift apart. */
export const POSTGRES_IMAGE =
  'postgres:18.7-trixie@sha256:eb63372c1e05c755f55fa30cbd07aecc443676fc6c0fa90b9002d01537841e1a';

/** The database every test file clones. Nothing stays connected to it once it is migrated. */
export const TEMPLATE_DATABASE = 'app_template';

/** How a test file reaches the run's server. Each URL names the `postgres` database. */
export interface DatabaseServer {
  /** The container's superuser: creates and drops the per-file databases, nothing else. */
  readonly adminUrl: string;
  /** `app_owner`, the non-superuser that owns each database and runs the migrations. */
  readonly ownerUrl: string;
  /** `app_api`, what the API connects as. */
  readonly appUrl: string;
  /** `app_admin`, what the admin endpoints connect as (ADR 0111). */
  readonly staffUrl: string;
  /** The container's id, for tests that run a tool the server's image ships, such as `pg_dump`. */
  readonly containerId: string;
}

declare module 'vitest' {
  export interface ProvidedContext {
    databaseServer: DatabaseServer;
  }
}

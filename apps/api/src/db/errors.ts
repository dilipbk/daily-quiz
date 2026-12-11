/**
 * What of a database error may be logged and reported (ADR 0099): its SQLSTATE and the names a
 * migration wrote. Never its message, detail, hint, where or internal query, which can quote a row
 * or a statement, nor the message of an error that wraps it (Drizzle's quotes the SQL and its
 * parameters).
 */
export interface DbErrorFields {
  readonly sqlstate: string;
  readonly severity?: string;
  readonly schema?: string;
  readonly table?: string;
  readonly column?: string;
  readonly constraint?: string;
  readonly dataType?: string;
  readonly routine?: string;
}

/** The identifier fields copied, under the names pg gives them. */
const IDENTIFIER_FIELDS = [
  'severity',
  'schema',
  'table',
  'column',
  'constraint',
  'dataType',
  'routine',
] as const;

const SQLSTATE = /^[A-Z0-9]{5}$/;
/**
 * A plain identifier of at most 63 characters, Postgres's limit. The protocol lets a function put
 * anything in the name fields, so a value of any other shape is dropped rather than trusted.
 */
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_$]{0,62}$/;
/** How many `cause` links below the thrown value a database error is looked for. */
const MAX_CAUSE_DEPTH = 5;

/**
 * The loggable fields of the database error that `error` is or wraps, or `undefined` when it is
 * none. A database error is one with a `severity` and a five-character SQLSTATE `code`: pg sets
 * `severity` only on a server's error, which tells its code from a Node code such as `EPIPE`.
 * This is the one function in the API that reads a database error's fields (ADR 0099, decision 4).
 */
export function dbErrorFields(error: unknown): DbErrorFields | undefined {
  let current = error;
  for (let depth = 0; depth <= MAX_CAUSE_DEPTH && current instanceof Error; depth += 1) {
    const candidate = current as { code?: unknown } & Partial<
      Record<(typeof IDENTIFIER_FIELDS)[number], unknown>
    >;
    const { code, severity } = candidate;
    if (typeof severity === 'string' && typeof code === 'string' && SQLSTATE.test(code)) {
      const fields: { -readonly [K in keyof DbErrorFields]: DbErrorFields[K] } = { sqlstate: code };
      for (const name of IDENTIFIER_FIELDS) {
        const value = candidate[name];
        if (typeof value === 'string' && IDENTIFIER.test(value)) fields[name] = value;
      }
      return fields;
    }
    current = current.cause;
  }
  return undefined;
}

/**
 * What a log line may say about any failure (ADR 0099, CS-26): the error's name, or the thrown
 * value's type when it is not an Error, and the SQLSTATE of the database error it is or wraps.
 * Never a message, which can quote a row, a statement or a connection string.
 */
export function errorLogFields(error: unknown): { error: string; sqlstate: string | undefined } {
  return {
    error: error instanceof Error ? error.name : typeof error,
    sqlstate: dbErrorFields(error)?.sqlstate,
  };
}

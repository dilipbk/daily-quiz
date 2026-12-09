// Logs are JSON lines without personal data (roadmap §7, ADR 0087): never an address, a query
// string, a header value or an error's message.

export type LogFields = Readonly<Record<string, string | number | boolean | undefined>>;

export interface Logger {
  info(msg: string, fields?: LogFields): void;
  error(msg: string, fields?: LogFields): void;
}

/** Writes nothing: the default for tests and for an app built without a logger. */
export const silentLogger: Logger = {
  info: () => undefined,
  error: () => undefined,
};

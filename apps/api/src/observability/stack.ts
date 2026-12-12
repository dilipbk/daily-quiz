// An error's frames without its message, for the crash output and the Sentry event alike (ADR 0087).
// No Sentry here: `crash.ts` runs without a DSN, when the SDK must never load.

/**
 * What V8 writes below an error's header: frame lines and nothing else. A message cut after its
 * stack was written leaves the rest of the old message here, so anything else means no frames.
 */
const V8_FRAME_LINES = /^(?:\n {4}at [^\n]*)*$/;

/**
 * The frame lines of a thrown value's stack, as V8 wrote them below its header: the name and the
 * message, as `Error.prototype.toString` gives them, or with Node's code as Node's own errors give
 * them. A message's later lines are part of that header, so none of them is taken for a frame. If
 * the stack does not begin with that exact header (the name or the message changed after the
 * stack was written, a custom `prepareStackTrace`, a thrown value that is not an Error), nothing
 * tells which lines are frames, and the result is empty.
 */
export function frameLinesOf(thrown: unknown): string {
  let stack: unknown;
  let headers: readonly string[];
  try {
    // Inside the try: a revoked proxy throws even on `instanceof`.
    if (!(thrown instanceof Error)) return '';
    stack = thrown.stack;
    const code: unknown = (thrown as { code?: unknown }).code;
    // Never the class's own `toString`, which could cut the message short of its header.
    headers = [
      Error.prototype.toString.call(thrown),
      `${thrown.name} [${String(code)}]: ${thrown.message}`,
    ];
  } catch {
    // A throwing getter or `toString`: callers run where a throw must never happen.
    return '';
  }
  if (typeof stack !== 'string') return '';
  const header = headers.find((candidate) => stack.startsWith(candidate));
  if (header === undefined) return '';
  const below = stack.slice(header.length);
  return V8_FRAME_LINES.test(below) ? below : '';
}

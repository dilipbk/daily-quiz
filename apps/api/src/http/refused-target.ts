// A request @hono/node-server refused to build (a backslash in the path, a Host with a space,
// `OPTIONS *`) reaches the app as a stand-in, so that it is counted, logged and answered like any
// target that doesn't parse (ADR 0085, 0095). The mark is held beside Node's own request object,
// where no header a client writes can set it.
import type { IncomingMessage } from 'node:http';

const refused = new WeakSet<IncomingMessage>();

/** Marks a request the adapter refused; the server calls it before the stand-in is fetched. */
export function markRefusedByAdapter(incoming: IncomingMessage): void {
  refused.add(incoming);
}

/** Whether the bindings beside a request belong to one the adapter refused. */
export function wasRefusedByAdapter(env: unknown): boolean {
  if (typeof env !== 'object' || env === null || !('incoming' in env)) return false;
  const { incoming } = env;
  return (
    typeof incoming === 'object' && incoming !== null && refused.has(incoming as IncomingMessage)
  );
}

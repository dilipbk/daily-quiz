export type CheckStatus = 'pass' | 'fail';

export interface Check {
  /** Stable and unique: the row's key on screen and in the evidence. */
  id: string;
  label: string;
  /** Exercises one engine feature. What it returns becomes the row's detail. */
  run: () => string | Promise<string>;
}

export interface CheckResult {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

const DEFAULT_TIMEOUT_MS = 5000;

const describeFailure = (thrown: unknown): string =>
  thrown instanceof Error ? thrown.message : String(thrown);

const runWithTimeout = (check: Check, timeoutMs: number): Promise<string> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`timed out after ${String(timeoutMs)} ms`));
    }, timeoutMs);

    // `Promise.resolve().then` turns a synchronous throw into a rejection too.
    Promise.resolve()
      .then(() => check.run())
      .then(resolve, reject)
      .finally(() => {
        clearTimeout(timer);
      });
  });

/**
 * Runs every check in order, one at a time, and never rejects because a check failed:
 * a missing engine feature is one failed row, and the checks after it still run.
 */
export async function runChecks(
  checks: readonly Check[],
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<CheckResult[]> {
  const seen = new Set<string>();
  for (const { id } of checks) {
    if (seen.has(id)) throw new Error(`duplicate check id: ${id}`);
    seen.add(id);
  }

  const results: CheckResult[] = [];
  for (const check of checks) {
    const { id, label } = check;

    try {
      const value = await runWithTimeout(check, timeoutMs);
      results.push({ id, label, status: 'pass', detail: value });
    } catch (thrown) {
      results.push({ id, label, status: 'fail', detail: describeFailure(thrown) });
    }
  }
  return results;
}

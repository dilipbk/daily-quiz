// Pure checks the smoke script runs on what `tz-check.ts` reports from the workspace's Node and
// from inside the image. They are unit-tested in `tests/smoke-checks.test.ts`.

/** What `tz-check.ts` prints, on the host and inside the image. */
export interface RuntimeReport {
  /** `process.version`, such as `v26.13.1`. */
  readonly node: string;
  readonly icu: string;
  /** The IANA time-zone data Node's ICU carries, such as `2026e`. */
  readonly tz: string;
  /** `localDateOf` at 2026-11-02T07:30Z in America/Vancouver. */
  readonly vancouver: string;
  /** `localDateOf` at 2026-06-15T10:30Z in Pacific/Kiritimati. */
  readonly kiritimati: string;
  /** The same instant in America/Coyhaique, a zone older data lacks: a date, or the error's name. */
  readonly coyhaique: string;
  /** The same instant in a zone that doesn't exist: the error's name, or the date it gave. */
  readonly unknownZone: string;
  readonly tzEnv: string | null;
  readonly icuDataEnv: string | null;
}

/**
 * How the image's runtime differs from the one `package.json` pins (`devEngines.runtime`,
 * ADR 0001) and from the workspace Node's ICU and zone data (ADR 0005). Empty when it doesn't.
 */
export function runtimeMismatches(
  pinned: string,
  workspace: RuntimeReport,
  image: RuntimeReport,
): string[] {
  const problems: string[] = [];
  if (workspace.node !== `v${pinned}`) {
    problems.push(
      `node: the workspace runs ${workspace.node}, package.json pins ${pinned}; run the smoke through pnpm`,
    );
  }
  if (image.node !== `v${pinned}`) {
    problems.push(`node: the image runs ${image.node}, package.json pins ${pinned}`);
  }
  for (const field of ['icu', 'tz'] as const) {
    if (image[field] !== workspace[field]) {
      problems.push(
        `${field}: the image has ${image[field]}, the workspace Node has ${workspace[field]}`,
      );
    }
  }
  return problems;
}

/** How a report departs from the dates and the environment ADR 0005 expects. Empty when it doesn't. */
export function timeZoneFailures(report: RuntimeReport): string[] {
  const problems: string[] = [];
  if (report.vancouver !== '2026-11-02') {
    problems.push(`Vancouver at 2026-11-02T07:30Z gave ${report.vancouver}, not 2026-11-02`);
  }
  if (report.kiritimati !== '2026-06-16') {
    problems.push(`Kiritimati at 2026-06-15T10:30Z gave ${report.kiritimati}, not 2026-06-16`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(report.coyhaique)) {
    problems.push(`America/Coyhaique was refused (${report.coyhaique}); the zone data is too old`);
  }
  if (report.unknownZone !== 'RangeError') {
    problems.push(`an unknown zone gave ${report.unknownZone}, not a RangeError`);
  }
  if (report.tzEnv !== null) problems.push(`TZ is set to ${report.tzEnv}; leave it unset`);
  if (report.icuDataEnv !== null) {
    problems.push(`NODE_ICU_DATA is set to ${report.icuDataEnv}; Node must use its own ICU`);
  }
  return problems;
}

/** What the API printed and how it exited when it refused to start. */
export interface Refusal {
  readonly code: number;
  readonly output: string;
}

/**
 * Why a refusal is not the one expected: exit 1, a line naming `variable` with `reason`, and none
 * of `secrets` printed. Empty when it is the one.
 */
export function refusalFailures(
  refusal: Refusal,
  expected: { readonly variable: string; readonly reason: string },
  secrets: readonly string[],
): string[] {
  const failures: string[] = [];
  if (refusal.code !== 1) failures.push(`the API exited ${String(refusal.code)}, not 1`);
  const naming = refusal.output.split('\n').filter((line) => line.includes(expected.variable));
  if (naming.length === 0) {
    failures.push(`the refusal does not name ${expected.variable}`);
  } else if (!naming.some((line) => line.includes(expected.reason))) {
    failures.push(`the refusal does not say ${expected.variable} ${expected.reason}`);
  }
  if (secrets.some((secret) => refusal.output.includes(secret))) {
    failures.push('the refusal printed a secret');
  }
  return failures;
}

export function imageSizeFailure(megabytes: number, budget: number): string | undefined {
  if (!(megabytes <= budget))
    return `the image is ${String(megabytes)} MB, over its ${String(budget)} MB budget`;
  if (megabytes < budget - 25)
    return `the image is ${String(megabytes)} MB, more than 25 MB under its ${String(budget)} MB budget: set IMAGE_BUDGET_MB to ${String(megabytes + 25)}`;
  return undefined;
}

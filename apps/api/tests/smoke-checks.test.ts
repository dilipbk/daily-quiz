import { describe, expect, it } from 'vitest';
import {
  imageSizeFailure,
  refusalFailures,
  runtimeMismatches,
  timeZoneFailures,
  type RuntimeReport,
} from '../smoke/checks.ts';

// The image must run the Node that package.json pins, with that Node's own ICU and zone data,
// because streak dates come from it (ADR 0001, ADR 0005, ADR 0051).
const workspace: RuntimeReport = {
  node: 'v26.13.1',
  icu: '78.3',
  tz: '2026e',
  vancouver: '2026-11-02',
  kiritimati: '2026-06-16',
  coyhaique: '2026-06-15',
  unknownZone: 'RangeError',
  tzEnv: null,
  icuDataEnv: null,
};

describe('runtimeMismatches', () => {
  it("is empty when the image runs the pinned Node with the workspace's ICU and zone data", () => {
    expect(runtimeMismatches('26.13.1', workspace, { ...workspace })).toEqual([]);
  });

  it('names the Node version when it differs from devEngines.runtime.version', () => {
    const problems = runtimeMismatches('26.13.1', workspace, { ...workspace, node: 'v26.13.0' });

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('v26.13.0');
    expect(problems[0]).toContain('26.13.1');
  });

  it("names ICU or tz when they differ from the workspace Node's", () => {
    const problems = runtimeMismatches('26.13.1', workspace, {
      ...workspace,
      icu: '74.2',
      tz: '2024b',
    });

    expect(problems).toHaveLength(2);
    expect(problems.join('\n')).toMatch(/icu.*74\.2.*78\.3/);
    expect(problems.join('\n')).toMatch(/tz.*2024b.*2026e/);
  });

  it('names the workspace Node when it is not the pinned one, since nothing then compares', () => {
    expect(
      runtimeMismatches('26.13.1', { ...workspace, node: 'v22.14.0' }, workspace).join('\n'),
    ).toContain('v22.14.0');
  });
});

describe('timeZoneFailures', () => {
  it('is empty for the dates ADR 0005 expects', () => {
    expect(timeZoneFailures(workspace)).toEqual([]);
  });

  it('names a wrong date, a refused Coyhaique, an accepted unknown zone and a set TZ', () => {
    const problems = timeZoneFailures({
      ...workspace,
      vancouver: '2026-11-01',
      coyhaique: 'RangeError',
      unknownZone: '2026-06-15',
      tzEnv: 'UTC',
    });

    expect(problems).toHaveLength(4);
    expect(problems.join('\n')).toMatch(/Vancouver.*2026-11-01/);
    expect(problems.join('\n')).toMatch(/Coyhaique.*RangeError/);
    expect(problems.join('\n')).toMatch(/unknown zone.*2026-06-15/);
    expect(problems.join('\n')).toMatch(/TZ.*UTC/);
  });

  it('names NODE_ICU_DATA when the image sets it', () => {
    expect(timeZoneFailures({ ...workspace, icuDataEnv: '/usr/share/icu' }).join('\n')).toContain(
      'NODE_ICU_DATA',
    );
  });
});

describe('refusalFailures', () => {
  const unset = { variable: 'DATABASE_URL', reason: 'is not set' };
  const owner = { variable: 'DATABASE_URL', reason: 'can change the schema' };

  it('passes the refusal it expects', () => {
    const refusal = { code: 1, output: 'DATABASE_URL is not set. Set it to app_api.\n' };
    expect(refusalFailures(refusal, unset, ['hunter2'])).toEqual([]);
  });

  it('fails a different refusal that names the same variable', () => {
    const refusal = { code: 1, output: 'DATABASE_URL is not set. Set it to app_api.\n' };
    expect(refusalFailures(refusal, owner, [])).toEqual([
      'the refusal does not say DATABASE_URL can change the schema',
    ]);
  });

  it('fails a wrong exit code and a printed secret', () => {
    const refusal = { code: 0, output: 'DATABASE_URL is not set: hunter2\n' };
    expect(refusalFailures(refusal, unset, ['hunter2'])).toEqual([
      'the API exited 0, not 1',
      'the refusal printed a secret',
    ]);
  });
});

describe('imageSizeFailure', () => {
  it('passes from the accepted size up to the budget', () => {
    expect(imageSizeFailure(304, 329)).toBeUndefined();
    expect(imageSizeFailure(329, 329)).toBeUndefined();
  });

  it('fails over the budget', () => {
    expect(imageSizeFailure(330, 329)).toBe('the image is 330 MB, over its 329 MB budget');
    expect(imageSizeFailure(NaN, 329)).toBe('the image is NaN MB, over its 329 MB budget');
  });

  it('fails more than 25 MB under the budget and names the budget to set', () => {
    expect(imageSizeFailure(303, 329)).toBe(
      'the image is 303 MB, more than 25 MB under its 329 MB budget: set IMAGE_BUDGET_MB to 328',
    );
  });
});

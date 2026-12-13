import { describe, expect, it } from 'vitest';
import { meanGapSeconds, runReviewTiming } from '../scripts/review-timing.ts';
import { createDb } from '../src/db/client.ts';
import { recordAudit } from '../src/staff/index.ts';
import { useTestDatabase } from './db/harness.ts';

// ADM-01: the time a review takes is read from the audit log.
const db = useTestDatabase();
const at = (seconds: number) => new Date(Date.UTC(2026, 11, 13, 9, 0, seconds));

describe('review-timing', () => {
  it('is the mean gap between decisions, whatever their order', () => {
    expect(meanGapSeconds([at(0), at(30), at(90)])).toBe(45);
    expect(meanGapSeconds([at(90), at(0), at(30)])).toBe(45);
    expect(meanGapSeconds([at(0)])).toBeUndefined();
  });

  it('ADM-01: reads the reviewer’s approvals and rejections since their last sign-in', async () => {
    const log = createDb(db.staffPool);
    // An earlier sitting, then a sign-in and six decisions 40 s apart. Other rows don't count.
    await recordAudit(log, { actor: 'rita', action: 'approve', at: at(-5000) });
    await recordAudit(log, { actor: 'rita', action: 'sign_in', at: at(-4000) });
    await recordAudit(log, { actor: 'rita', action: 'reject', at: at(-3000) });
    await recordAudit(log, { actor: 'rita', action: 'sign_in', at: at(-10) });
    for (let n = 0; n < 6; n += 1) {
      await recordAudit(log, {
        actor: 'rita',
        action: n === 2 ? 'reject' : 'approve',
        at: at(n * 40),
      });
    }
    await recordAudit(log, { actor: 'rita', action: 'edit', at: at(2000) });
    await recordAudit(log, { actor: 'sam', action: 'sign_in', at: at(100) });
    await recordAudit(log, { actor: 'sam', action: 'approve', at: at(3000) });

    const lines: string[] = [];
    const env = { ADMIN_DATABASE_URL: db.staffUrl };
    expect(await runReviewTiming(['rita'], env, (line) => lines.push(line))).toBe(0);
    expect(lines).toEqual(['rita: 6 decisions since the last sign-in, 40.0 s apart on average']);
  });

  it('refuses a missing handle, and a reviewer with fewer than two decisions', async () => {
    const lines: string[] = [];
    const env = { ADMIN_DATABASE_URL: db.staffUrl };
    expect(await runReviewTiming([], env, (line) => lines.push(line))).toBe(1);
    expect(await runReviewTiming(['nobody'], env, (line) => lines.push(line))).toBe(1);
    expect(lines).toEqual([
      'usage: review-timing <handle>',
      'nobody has fewer than two decisions since the last sign-in.',
    ]);
  });
});

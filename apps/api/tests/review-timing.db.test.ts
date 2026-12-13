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

  it('ADM-01: reads a reviewer’s last 21 approvals and rejections from the audit log', async () => {
    const log = createDb(db.staffPool);
    // 25 decisions 40 s apart, after a slow start the last 21 leave out; other rows don't count.
    await recordAudit(log, { actor: 'rita', action: 'approve', at: at(-5000) });
    for (let n = 0; n < 25; n += 1) {
      await recordAudit(log, {
        actor: 'rita',
        action: n % 5 === 0 ? 'reject' : 'approve',
        at: at(n * 40),
      });
    }
    await recordAudit(log, { actor: 'rita', action: 'edit', at: at(2000) });
    await recordAudit(log, { actor: 'sam', action: 'approve', at: at(3000) });

    const lines: string[] = [];
    const env = { ADMIN_DATABASE_URL: db.staffUrl };
    expect(await runReviewTiming(['rita'], env, (line) => lines.push(line))).toBe(0);
    expect(lines).toEqual(['rita: 21 decisions, 40.0 s apart on average']);
  });

  it('refuses a missing handle, and a reviewer with fewer than two decisions', async () => {
    const lines: string[] = [];
    const env = { ADMIN_DATABASE_URL: db.staffUrl };
    expect(await runReviewTiming([], env, (line) => lines.push(line))).toBe(1);
    expect(await runReviewTiming(['nobody'], env, (line) => lines.push(line))).toBe(1);
    expect(lines).toEqual([
      'usage: review-timing <handle>',
      'nobody has fewer than two decisions in the audit log.',
    ]);
  });
});

import { isValidTimeZone } from '@repo/game-rules';
import { expect, it } from 'vitest';

// ADR 0005: streak days are credited by the zone data inside Node, so a downgrade must fail.
it("the runtime's zone data is 2026e or newer and knows America/Coyhaique", () => {
  expect((process.versions.tz ?? '') >= '2026e').toBe(true);
  expect(isValidTimeZone('America/Coyhaique')).toBe(true);
});

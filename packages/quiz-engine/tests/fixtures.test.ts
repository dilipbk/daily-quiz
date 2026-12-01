import { describe, expect, it } from 'vitest';
import { runScoringFixtures } from '../src/core/conformance.ts';
import { gradeSchema } from '../src/core/module.ts';
import { scoreInputSchema, scoringConfigSchema } from '../src/core/scoring.ts';
import { gradingFixtures, runSharedFixtures, scoringFixtures } from '../src/fixtures/index.ts';
import { mvpRegistry } from '../src/types/index.ts';

describe('shared fixtures', () => {
  it("every fixture question parses with the registry's question schema", () => {
    for (const fixture of gradingFixtures) {
      const result = mvpRegistry.questionSchema.safeParse(fixture.question);

      expect(result.error?.issues, fixture.id).toBeUndefined();
    }
  });

  it("fixture ids are unique and start with their question's type", () => {
    const ids = gradingFixtures.map((fixture) => fixture.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const fixture of gradingFixtures) {
      expect(fixture.id.startsWith(`${fixture.question.type}/`), fixture.id).toBe(true);
    }
  });

  it('every fixture cites a requirement and expects a sound grade under sound tunables', () => {
    for (const fixture of gradingFixtures) {
      expect(fixture.cites, fixture.id).not.toHaveLength(0);
      expect(gradeSchema.safeParse(fixture.expected).success, fixture.id).toBe(true);
      if (fixture.tunables !== undefined) {
        expect(mvpRegistry.tunablesSchema.safeParse(fixture.tunables).success, fixture.id).toBe(
          true,
        );
      }
    }
  });

  // Computed from the registry, so a type added without its fixtures fails here.
  it('every registered type has a fixture for correct, incorrect, unanswered and invalid', () => {
    for (const type of mvpRegistry.types) {
      const statuses = new Set(
        gradingFixtures
          .filter((fixture) => fixture.question.type === type)
          .map((fixture) => fixture.expected.status),
      );

      expect([...statuses].sort(), type).toEqual(['correct', 'incorrect', 'invalid', 'unanswered']);
    }
  });

  it('every scoring fixture has its own id, cites a requirement and holds values the schemas accept', () => {
    const ids = scoringFixtures.map((fixture) => fixture.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const fixture of scoringFixtures) {
      expect(fixture.id.startsWith('scoring/'), fixture.id).toBe(true);
      expect(fixture.cites, fixture.id).not.toHaveLength(0);
      expect(scoringConfigSchema.safeParse(fixture.config).success, fixture.id).toBe(true);
      expect(fixture.inputs, fixture.id).not.toHaveLength(0);
      for (const input of fixture.inputs) {
        expect(scoreInputSchema.safeParse(input).success, fixture.id).toBe(true);
      }
    }
  });

  it('§10.5: the shared fixture for the DS-01 example scores 112', () => {
    const example = scoringFixtures.filter((fixture) => fixture.id === 'scoring/ds-01-example');

    expect(example.map((fixture) => fixture.expected.answers)).toEqual([
      [{ base: 80, speedBonus: 32, combo: 0, total: 112, streak: 1 }],
    ]);
    expect(runScoringFixtures(example)).toEqual({ ran: 1, failures: [] });
  });

  it('D13: the shared fixtures at and beyond the Standard limit keep their base points and earn no speed bonus', () => {
    const citingD13 = scoringFixtures.filter((fixture) => fixture.cites.includes('D13'));
    const late = citingD13.filter((fixture) => fixture.id !== 'scoring/untimed-setting');

    expect(citingD13.map((fixture) => fixture.id).sort()).toEqual([
      'scoring/at-the-limit',
      'scoring/d13-beyond-standard',
      'scoring/one-ms-past-the-limit',
      'scoring/untimed-setting',
    ]);
    for (const fixture of late) {
      for (const answer of fixture.expected.answers) {
        expect(answer.speedBonus, fixture.id).toBe(0);
        expect(answer.total, fixture.id).toBe(answer.base);
        expect(answer.base, fixture.id).toBeGreaterThan(0);
      }
    }
    expect(runScoringFixtures(late)).toEqual({ ran: 3, failures: [] });
  });

  // "Untimed" is the A11Y-08 timer setting, which is scored against the Standard limit (ADR 0084).
  // The play with no clock is Relaxed, so that is what its fixture is called.
  it('PLAY-02: the fixture that is not timed is named for Relaxed, and none is named "untimed"', () => {
    const relaxed = scoringFixtures.filter((fixture) => fixture.id === 'scoring/relaxed');

    expect(scoringFixtures.map((fixture) => fixture.id)).not.toContain('scoring/untimed');
    expect(relaxed.map((fixture) => fixture.cites)).toEqual([['§10.5', 'PLAY-02']]);
    expect(relaxed.flatMap((fixture) => fixture.inputs.map((input) => input.timing))).toEqual([
      { timed: false },
    ]);
    expect(
      relaxed.flatMap((fixture) => fixture.expected.answers.map((answer) => answer.speedBonus)),
    ).toEqual([0]);
    expect(runScoringFixtures(relaxed)).toEqual({ ran: 1, failures: [] });
  });

  it('D13, A11Y-08: the Untimed-setting fixture is timed: a speed bonus inside the Standard limit, base points and combo long after it', () => {
    const untimedSetting = scoringFixtures.filter(
      (fixture) => fixture.id === 'scoring/untimed-setting',
    );
    const answers = untimedSetting.flatMap((fixture) =>
      fixture.inputs.map((input, index) => ({
        timing: input.timing,
        status: input.grade.status,
        expected: fixture.expected.answers[index],
      })),
    );
    const timed = answers.flatMap((answer) =>
      answer.timing.timed ? [{ ...answer, timing: answer.timing }] : [],
    );
    const inside = timed.filter(({ timing }) => timing.elapsedMs < timing.standardLimitMs);
    const longAfter = timed.filter(({ timing }) => timing.elapsedMs > 10 * timing.standardLimitMs);

    expect(untimedSetting.map((fixture) => fixture.cites)).toEqual([['§10.5', 'D13', 'A11Y-08']]);
    // Every answer is scored against the limit, and none is a timeout: the setting has no deadline.
    expect(timed).toHaveLength(answers.length);
    expect(answers.map((answer) => answer.status)).toEqual(answers.map(() => 'correct'));
    expect(inside).not.toHaveLength(0);
    expect(longAfter).not.toHaveLength(0);
    for (const { expected } of inside) expect(expected?.speedBonus).toBeGreaterThan(0);
    for (const { expected } of longAfter) {
      expect(expected?.speedBonus).toBe(0);
      expect(expected?.base).toBeGreaterThan(0);
      // The run goes on through a late answer: it keeps the combo it had coming.
      expect(expected?.combo).toBeGreaterThan(0);
    }
    expect(runScoringFixtures(untimedSetting)).toEqual({ ran: 1, failures: [] });
  });

  it('QT-02: every shared fixture passes', () => {
    expect(gradingFixtures.length).toBeGreaterThan(0);
    expect(scoringFixtures.length).toBeGreaterThan(0);
    expect(runSharedFixtures()).toEqual({
      ran: gradingFixtures.length + scoringFixtures.length,
      failures: [],
    });
  });
});

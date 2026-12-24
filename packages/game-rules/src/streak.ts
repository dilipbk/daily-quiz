import { addDays, daysBetween, localDateOf, type LocalDate } from './local-date.ts';
import {
  DEFAULT_GAME_RULES,
  isDailySet,
  type GameRules,
  type PlayMode,
  type SessionSource,
} from './rules.ts';
import { assertCount } from './validate.ts';

/**
 * Whether a completed session extends the streak (STK-01, ADR 0004): either daily set,
 * or any other source with enough questions. A Practice replay never does. The score
 * doesn't matter.
 */
export function isQualifyingSession(
  session: { source: SessionSource; mode: PlayMode; questionCount: number },
  rules: GameRules = DEFAULT_GAME_RULES,
): boolean {
  assertCount(session.questionCount, 'questionCount');
  if (session.mode === 'practice') return false;
  return isDailySet(session.source) || session.questionCount >= rules.streak.minQuestions;
}

/**
 * - `inactive`: there is no streak.
 * - `lit`: today is credited (or a later date is, after a flight west).
 * - `at_risk`: the streak is alive and today is not credited yet.
 * - `frozen`: as `at_risk`, and a freeze covered yesterday.
 */
export type StreakStatus = 'inactive' | 'lit' | 'at_risk' | 'frozen';

export interface MilestoneHit {
  milestone: number;
  /** The credited date on which the streak reached the milestone. */
  date: LocalDate;
}

export interface StreakState {
  /** Credited days in the streak that is alive now. A frozen day keeps it alive but adds nothing. */
  current: number;
  /**
   * The longest streak in this replay. It survives a break. It is not a high-water mark:
   * a late sync, or a day credited ahead of today, can lower it, so the server stores its
   * own (ADR 0004).
   */
  best: number;
  freezesHeld: number;
  status: StreakStatus;
  lastCreditedDate: LocalDate | null;
  /** Every day a freeze covered, oldest first. */
  frozenDates: readonly LocalDate[];
  /** Every milestone reached, oldest first. A new streak reaches the early ones again. */
  milestoneHits: readonly MilestoneHit[];
}

/**
 * The streak that follows from a set of credited local dates, seen on `today`.
 *
 * It is a replay of the rule over the whole set, so duplicates and the order the dates
 * arrived in can't change the answer (roadmap §4.3 item 4). A session that syncs late is
 * replayed with the rest. It usually returns the freeze that had covered its day, and it
 * can also change what followed, even end a streak that looked alive (ADR 0004).
 *
 * The rule, day by day: a credited day adds one, and a milestone grants freezes up to the
 * most a player may hold. A day that is over with no credit is covered by a held freeze;
 * with none held, the streak ends. Today is never held against the player.
 */
export function deriveStreak(
  creditedDates: Iterable<LocalDate>,
  today: LocalDate,
  rules: GameRules = DEFAULT_GAME_RULES,
): StreakState {
  const { milestones, maxFreezesHeld, freezesPerMilestone } = rules.streak;
  const dates = [...new Set(creditedDates)].sort();

  let current = 0;
  let best = 0;
  let freezesHeld = 0;
  const frozenDates: LocalDate[] = [];
  const milestoneHits: MilestoneHit[] = [];

  // The `missed` days after `from` went by with no credit. Counting them, not walking them,
  // keeps a player who returns after years as cheap as one who missed a day.
  const passMissedDays = (from: LocalDate, missed: number): void => {
    if (missed <= 0 || current === 0) return;
    const covered = Math.min(freezesHeld, missed);
    for (let offset = 1; offset <= covered; offset++) frozenDates.push(addDays(from, offset));
    freezesHeld -= covered;
    if (covered < missed) current = 0;
  };

  let previous: LocalDate | null = null;
  for (const date of dates) {
    if (previous !== null) {
      // Only days before today are over. A gap that reaches past today is not missed yet.
      const daysOver = Math.min(daysBetween(previous, date), daysBetween(previous, today)) - 1;
      passMissedDays(previous, daysOver);
    }
    current += 1;
    best = Math.max(best, current);
    if (milestones.includes(current)) {
      milestoneHits.push({ milestone: current, date });
      freezesHeld = Math.min(maxFreezesHeld, freezesHeld + freezesPerMilestone);
    }
    previous = date;
  }
  if (previous !== null) passMissedDays(previous, daysBetween(previous, today) - 1);

  let status: StreakStatus;
  if (current === 0) status = 'inactive';
  else if (previous !== null && previous >= today) status = 'lit';
  else status = frozenDates.includes(addDays(today, -1)) ? 'frozen' : 'at_risk';

  return {
    current,
    best,
    freezesHeld,
    status,
    lastCreditedDate: previous,
    frozenDates,
    milestoneHits,
  };
}

/** When and where a qualifying session was completed. */
export interface Completion {
  /** The completion instant, in milliseconds since the epoch (OFF-04). */
  completedAt: number;
  /** The IANA time zone of the device at that instant. */
  timeZone: string;
}

/**
 * The streak that follows from a set of qualifying completions, seen at `now`.
 *
 * Each completion is credited to the calendar date in its own zone at its own instant
 * (STK-03, ADR 0003). No completion's day depends on another's, so travel between zones
 * needs no special case and a late or repeated arrival changes nothing.
 */
export function streakFromCompletions(
  completions: Iterable<Completion>,
  now: { instant: number; timeZone: string },
  rules: GameRules = DEFAULT_GAME_RULES,
): StreakState {
  const creditedDates = new Set<LocalDate>();
  for (const { completedAt, timeZone } of completions) {
    creditedDates.add(localDateOf(completedAt, timeZone));
  }
  return deriveStreak(creditedDates, localDateOf(now.instant, now.timeZone), rules);
}

/** The next milestone after a streak of this length, or `null` past the last one (STK-06). */
export function nextMilestone(
  streak: number,
  rules: GameRules = DEFAULT_GAME_RULES,
): number | null {
  const ahead = rules.streak.milestones.filter((milestone) => milestone > streak);
  return ahead.length > 0 ? Math.min(...ahead) : null;
}

/**
 * The streak once a completion credited to `creditedDate` counts, before the server has said so
 * (STK-02): the server's count, plus one when that date is later than the last one it counted.
 * Dates are `YYYY-MM-DD`, as the contracts carry them, so they compare as strings.
 *
 * shortcut: after a missed day (progress cached offline) this still adds one where the server may
 * restart at 1; it ends once a sent result brings the server's count back.
 */
export function optimisticStreak(
  streak: { current: number; lastCreditedDate: string | null },
  creditedDate: string,
): number {
  const { current, lastCreditedDate } = streak;
  return lastCreditedDate !== null && lastCreditedDate >= creditedDate ? current : current + 1;
}

// ADR 0137 decision 9's limits, both tunable: here until launch data asks for a change without a release.
const atRiskFromHour = 18;
const atRiskFromStreak = 2;

/**
 * Whether Today shows "At risk" (ADR 0137 decision 9): from 6 PM, on a streak of 2 days or longer
 * with no freeze held, while nothing has credited the day. Narrower than the status `at_risk`,
 * which is true from midnight.
 */
export function showsAtRisk(
  streak: {
    current: number;
    freezesHeld: number;
    status: StreakStatus;
    lastCreditedDate: string | null;
  },
  now: {
    /** The server answer's own, not `optimisticProgress`'s, which moves it to the device's date. */
    asOfDate: string;
    date: LocalDate;
    /** The hour on the player's clock, 0 to 23. Not hours since midnight: a day can last 23 or 25. */
    hour: number;
  },
): boolean {
  const { current, freezesHeld, status, lastCreditedDate } = streak;
  if (now.hour < atRiskFromHour || current < atRiskFromStreak || freezesHeld > 0) return false;
  if (lastCreditedDate === null || lastCreditedDate >= now.date) return false;
  // Alive: yesterday was credited, or a freeze covered it. An old answer can't say the second.
  return (
    lastCreditedDate === addDays(now.date, -1) || (status === 'frozen' && now.asOfDate === now.date)
  );
}

/**
 * Whether a freeze covered yesterday (STK-04). Once today counts the status is only `lit`, so then
 * a streak that goes on over a day not played says it.
 */
export function freezeCoveredYesterday(
  streak: { current: number; status: StreakStatus; lastCreditedDate: string | null },
  now: {
    /** The server answer's own, as in `showsAtRisk`. */
    asOfDate: string;
    date: LocalDate;
    playedDates: readonly string[];
  },
): boolean {
  const { current, status, lastCreditedDate } = streak;
  if (now.asOfDate !== now.date) return false;
  if (status === 'frozen') return true;
  const countsToday = status === 'lit' && lastCreditedDate === now.date && current > 1;
  return countsToday && !now.playedDates.includes(addDays(now.date, -1));
}

/**
 * The milestone a streak reached for the first time on `date`, or `null` (STK-06). A later streak
 * that reaches it again earns no new badge.
 *
 * shortcut: a streak that only equals an earlier best also looks new; tell them apart once the API
 * sends the badges (STK-06).
 */
export function milestoneReachedOn(
  {
    current,
    best,
    lastCreditedDate,
  }: { current: number; best: number; lastCreditedDate: string | null },
  date: LocalDate,
  rules: GameRules = DEFAULT_GAME_RULES,
): number | null {
  const isNew = lastCreditedDate === date && best === current;
  return isNew && rules.streak.milestones.includes(current) ? current : null;
}

/** Whether the streak's next day earns the player's first streak freeze ever (STK-04). */
export function earnsFirstFreeze(
  { current, best }: { current: number; best: number },
  rules: GameRules = DEFAULT_GAME_RULES,
): boolean {
  const first = Math.min(...rules.streak.milestones);
  return best < first && current + 1 === first;
}

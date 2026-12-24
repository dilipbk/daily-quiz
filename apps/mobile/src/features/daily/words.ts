import type { Today } from '@repo/contracts';
import type { PlayerType } from '@repo/game-rules';
import type { TFunction } from 'i18next';

import type { SlowStage } from '../../design-system/components';
import { domainOf } from '../../lib/domains';
import { formatDuration } from '../../lib/i18n/duration';
import { gameRules } from '../sync';

/** A friend's challenge the player is back from, with its points (ADR 0117). */
export interface ChallengeBack {
  name: string;
  mine: number;
  theirs: number;
  /** What Play offers, when the line may name it. */
  next?: 'daily_5' | 'global_daily';
}

/** Points decide, and equal points is a draw (ADR 0117). */
export const resultOf = ({ mine, theirs }: ChallengeBack) =>
  mine === theirs ? 'draw' : mine > theirs ? 'won' : 'lost';

/** Where the player stands with today's eight. `marks` are the answers so far, in order. */
export type Day =
  | { state: 'loading'; date: string; slow: Exclude<SlowStage, 'timedOut'> }
  | { state: 'failed'; offline: boolean }
  /** A Returning player's Daily 5, before the eight (ADR 0136). */
  | {
      state: 'warm_up';
      interests: readonly string[];
      corrected?: number;
      challenge?: ChallengeBack;
      /** The player finished a friend's challenge, and who won isn't known yet. */
      challengeWaits?: boolean;
    }
  | {
      state: 'before';
      date: string;
      domains: readonly string[];
      type: PlayerType | undefined;
      /** Something finished today has counted for the streak already. */
      counted: boolean;
      /** The days of the streak, today's included once it counts. */
      streak?: number;
      earnsFirstFreeze?: boolean;
      atRisk?: boolean;
      /** A freeze covered yesterday. */
      froze?: boolean;
      /** The days of a streak that the server corrected with the last result. */
      corrected?: number;
      /** Reached by what the player is back from. */
      milestone?: number;
      interests?: readonly string[];
      yesterday?: Today['yesterday'];
      offline: boolean;
      challenge?: ChallengeBack;
      challengeWaits?: boolean;
    }
  | {
      state: 'part';
      domains: readonly string[];
      marks: readonly boolean[];
      challenge?: ChallengeBack;
      challengeWaits?: boolean;
    }
  | {
      state: 'after';
      /** Only the first question's when the others are not on the phone. */
      domains: readonly string[];
      marks: readonly boolean[];
      percentile: number | null | undefined;
      /** On the way back from the eight, until the player leaves Today. */
      fresh: boolean;
      /** The rank came after the player had left the score. */
      rankIsNew?: boolean;
      /** Why the result has no rank yet: `waiting` is on a phone that is online. */
      sync?: 'offline' | 'waiting' | 'failed';
      corrected?: number;
      milestone?: number;
      /** Nothing is left to play today. */
      done?: boolean;
      minutesLeft: number;
      challenge?: ChallengeBack;
      challengeWaits?: boolean;
    };

export interface Words {
  headline: string;
  /** Spoken in place of the headline, which then opens the answers or the comparison. */
  headlineLabel?: string;
  line?: string;
  lineLabel?: string;
  /** What is said of the line on the way back, when that is not all of it. */
  said?: string;
  /** What the line tells that wasn't known before: said once, and shown until the player leaves. */
  tells?: 'sync' | 'rank' | 'streak' | 'challenge';
  /** Play's words while it holds the Global Daily; after it, Play's words come from what it holds. */
  play?: string;
  /** The spoken text of Octo's picture. */
  octo: string;
}

/** Below half, a share of players beaten is no praise, so the score stands in for it. */
const worthSaying = (percentile: number | null | undefined): percentile is number =>
  typeof percentile === 'number' && percentile >= 50;

/** What Today says (ADR 0136; ADR 0137 decisions 8 and 12). */
export function wordsOf(day: Day, t: TFunction): Words {
  const words = wordsOfDay(day, t);
  if ('challenge' in day && day.challenge)
    return { ...words, lineLabel: undefined, ...wordsBack(day, day.challenge, t) };
  // A result that couldn't be sent has a button, which its own line explains.
  const failed = day.state === 'after' && day.sync === 'failed';
  if (!('challengeWaits' in day) || !day.challengeWaits || failed) return words;
  return {
    ...words,
    line: t('today.challenge.waits'),
    lineLabel: undefined,
    tells: undefined,
    ...(day.state === 'after' && {
      octo: t('today.octo.after', { mood: 'ready', ...scoreOf(day.marks, t) }),
    }),
  };
}

/** Octo's mood after a challenge, which is also its face: never sad after a loss. */
export const moodAfter = (challenge: ChallengeBack) =>
  ({ won: 'done', lost: 'ready', draw: 'hello' })[resultOf(challenge)] as
    'done' | 'ready' | 'hello';

/** Who won, in place of the day's own headline until the player leaves (DS-14). */
function wordsBack(
  day: Extract<Day, { challenge?: ChallengeBack }>,
  challenge: ChallengeBack,
  t: TFunction,
) {
  const { name, mine, theirs, next } = challenge;
  const result = resultOf(challenge);
  const headline = t('today.challenge.headline', { result, name });
  const [high, low] = [Math.max(mine, theirs), Math.min(mine, theirs)];
  const points = t('today.challenge.points', { result, high, low });
  const mood = moodAfter(challenge);
  const whats = { before: 'eight', warm_up: 'daily_5', part: 'part' } as const;
  return {
    headline,
    headlineLabel: t('today.challenge.compare', { headline }),
    line: next ? t('today.challenge.next', { points, next }) : points,
    said: points,
    tells: 'challenge' as const,
    octo:
      day.state === 'after'
        ? t('today.octo.afterChallenge', { mood, ...scoreOf(day.marks, t) })
        : t('today.octo.holding', {
            mood,
            what: whats[day.state],
            subjects: day.state === 'before' ? subjects(day.domains, t) : '',
          }),
  };
}

function wordsOfDay(day: Day, t: TFunction): Words {
  const title = (date: string) => t('today.eight.title', { date: new Date(`${date}T12:00:00`) });
  const subject = (domain = '') => t(domainOf(domain).nameKey);

  switch (day.state) {
    case 'loading':
      return {
        headline: title(day.date),
        line: t(`today.eight.wait.${day.slow}`),
        play: t(day.slow === 'slow' ? 'today.eight.retry' : 'today.eight.getting'),
        octo: t('today.octo.waits'),
      };

    case 'failed': {
      const why = day.offline ? 'offline' : 'failed';
      return {
        headline: t(`today.eight.${why}.title`),
        line: t(`today.eight.${why}.line`),
        play: t('today.eight.retry'),
        octo: t('today.octo.sorry'),
      };
    }

    case 'warm_up':
      return {
        headline: t('today.eight.welcome'),
        line: day.interests.length > 0 ? t('today.eight.warmUp') : undefined,
        ...correctedLine(day, t),
        octo: t('today.octo.wakes'),
      };

    case 'before': {
      const first = day.type === 'first_day';
      return {
        headline: headlineBefore(day, t) ?? title(day.date),
        line: lineBefore(day, t),
        // Offline, how the eight can be played comes first.
        ...(!day.offline && correctedLine(day, t)),
        play: t(first ? 'today.eight.playFirst' : 'today.eight.play'),
        octo: t('today.octo.holds', { subjects: subjects(day.domains, t) }),
      };
    }

    case 'part': {
      const { right, wrong } = questions(day.marks);
      const ahead = day.domains.slice(day.marks.length);
      return {
        headline: t('today.eight.left', { count: ahead.length }),
        line: t('today.eight.soFar', { count: right.length, subject: subject(ahead[0]) }),
        play: t('today.eight.continue', { at: day.marks.length + 1 }),
        octo: t('today.octo.part', {
          right: right.length,
          rightOnes: list(right, t),
          wrong: wrong.length,
          wrongOnes: list(wrong, t),
          subjects: subjects(ahead, t),
        }),
      };
    }

    case 'after': {
      const { right: correct } = scoreOf(day.marks, t);
      const score = { correct, total: day.marks.length };
      const { fresh } = day;
      const headline = fresh
        ? t('today.eight.score', score)
        : day.done
          ? t('today.eight.done')
          : t('today.eight.scoreToday', score);
      return {
        headline,
        headlineLabel: t('today.eight.seeAnswers', { headline }),
        ...lineAfter(day, t),
        octo:
          day.done && !fresh
            ? t('today.octo.sleeps', { right: correct })
            : t('today.octo.after', { mood: fresh ? 'done' : 'ready', ...scoreOf(day.marks, t) }),
      };
    }
  }
}

function headlineBefore(
  { type, counted, streak = 0 }: Extract<Day, { state: 'before' }>,
  t: TFunction,
) {
  if (type === 'first_day') return t('today.eight.meet');
  if (type === 'returning') return t(counted ? 'today.eight.warmedUp' : 'today.eight.welcome');
  if (type === 'building' && !counted && streak > 0)
    return t('today.eight.build', { count: streak + 1 });
  return undefined;
}

const correctedLine = ({ corrected }: { corrected?: number }, t: TFunction) =>
  corrected === undefined
    ? {}
    : { line: t('today.eight.corrected', { count: corrected }), tells: 'streak' as const };

const milestoneLine = (count: number, t: TFunction) =>
  t('today.eight.milestone', {
    count,
    first: count === Math.min(...gameRules().streak.milestones) ? 'yes' : 'no',
  });

/** The first that fits: how the eight can be played, the streak's news, then a reason to play. */
function lineBefore(day: Extract<Day, { state: 'before' }>, t: TFunction) {
  const { type, counted, streak = 0, domains, interests, yesterday } = day;
  if (day.offline) return t('today.eight.kept');
  if (day.froze) return t('today.eight.froze');
  if (day.milestone) return milestoneLine(day.milestone, t);
  if (type === 'first_day') return t(counted ? 'today.eight.same' : 'today.eight.start');
  if (counted) return t('today.eight.ifYouWant');
  if (type === 'building' && day.earnsFirstFreeze) return t('today.eight.firstFreeze');
  if (day.atRisk) return t('today.eight.atRisk', { count: streak + 1 });
  const [first] = domains;
  if (type === 'occasional' && first && interests?.includes(first))
    return t('today.eight.topic', { subject: t(domainOf(first).nameKey) });
  if (!yesterday) return undefined;
  const { percentile, correctCount: correct, questionCount: total } = yesterday;
  return worthSaying(percentile)
    ? t('today.eight.beat', { share: percentile / 100 })
    : t('today.eight.yesterday', { correct, total });
}

/** The first that fits: the result on its way, the news it brought, then the countdown. */
function lineAfter(
  {
    sync,
    corrected,
    fresh,
    milestone,
    rankIsNew,
    percentile,
    minutesLeft,
  }: Extract<Day, { state: 'after' }>,
  t: TFunction,
): Pick<Words, 'line' | 'lineLabel' | 'tells'> {
  if (sync === 'failed') return { line: t('today.eight.sync.failed'), tells: 'sync' };
  if (corrected) return correctedLine({ corrected }, t);
  if (fresh && milestone) return { line: milestoneLine(milestone, t) };
  if (sync) return { line: t(`today.eight.sync.${sync}`), tells: 'sync' };
  if ((fresh || rankIsNew) && worthSaying(percentile))
    return { line: t('today.eight.better', { share: percentile / 100 }), tells: 'rank' };
  return {
    line: nextEight(minutesLeft, 'shown', t),
    lineLabel: nextEight(minutesLeft, 'spoken', t),
  };
}

const nextEight = (minutes: number, form: 'shown' | 'spoken', t: TFunction) =>
  minutes < 1
    ? t(`today.eight.lastMinute.${form}`)
    : t('today.eight.next', { duration: formatDuration(minutes * 60_000, 'hours', form) });

/** The question numbers answered right, and those answered wrong. */
function questions(marks: readonly boolean[]) {
  const of = (right: boolean) =>
    marks.flatMap((mark, index) => (mark === right ? String(index + 1) : []));
  return { right: of(true), wrong: of(false) };
}

/** How the eight went, as Octo's spoken text counts it. */
function scoreOf(marks: readonly boolean[], t: TFunction) {
  const { right, wrong } = questions(marks);
  return { right: right.length, wrong: wrong.length, wrongOnes: list(wrong, t) };
}

/** "1, 3 and 7". Hermes has no `Intl.ListFormat`. */
const list = (items: readonly string[], t: TFunction) =>
  items.length < 2
    ? items.join('')
    : t('today.octo.list', { rest: items.slice(0, -1).join(', '), last: items.at(-1) });

/** Each subject once, in order: "Science twice, Entertainment". */
const subjects = (domains: readonly string[], t: TFunction) =>
  [...new Set(domains)]
    .map((domain) =>
      t('today.octo.subject', {
        subject: t(domainOf(domain).nameKey),
        count: domains.filter((other) => other === domain).length,
      }),
    )
    .join(', ');

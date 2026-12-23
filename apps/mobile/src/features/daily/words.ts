import type { Today } from '@repo/contracts';
import type { PlayerType } from '@repo/game-rules';
import type { TFunction } from 'i18next';

import type { SlowStage } from '../../design-system/components';
import { domainOf } from '../../lib/domains';
import { formatDuration } from '../../lib/i18n/duration';

/** Where the player stands with today's eight. `marks` are the answers so far, in order. */
export type Day =
  | { state: 'loading'; date: string; slow: Exclude<SlowStage, 'timedOut'> }
  | { state: 'failed'; offline: boolean }
  | {
      state: 'before';
      date: string;
      domains: readonly string[];
      type: PlayerType | undefined;
      /** Something finished today has counted for the streak already. */
      counted: boolean;
      yesterday?: Today['yesterday'];
      offline: boolean;
    }
  | { state: 'part'; domains: readonly string[]; marks: readonly boolean[] }
  | {
      state: 'after';
      domains: readonly string[];
      marks: readonly boolean[];
      percentile: number | null | undefined;
      /** On the way back from the eight, until the player leaves Today. */
      fresh: boolean;
      minutesLeft: number;
    };

export interface Words {
  headline: string;
  /** Spoken in place of the headline, which then opens the answers. */
  headlineLabel?: string;
  line?: string;
  lineLabel?: string;
  /** Play's words while it holds the Global Daily; after it, Play's words come from what it holds. */
  play?: string;
  /** The spoken text of Octo's picture. */
  octo: string;
}

/** Below half, a share of players beaten is no praise, so the score stands in for it. */
const worthSaying = (percentile: number | null | undefined): percentile is number =>
  typeof percentile === 'number' && percentile >= 50;

/** What Today says about the eight (ADR 0137 decisions 8 and 12). */
export function wordsOf(day: Day, t: TFunction): Words {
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

    case 'before': {
      const first = day.type === 'first_day';
      return {
        headline: first ? t('today.eight.meet') : title(day.date),
        line: lineBefore(day, t),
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
      const { right, wrong } = questions(day.marks);
      const score = { correct: right.length, total: day.marks.length };
      const headline = t(day.fresh ? 'today.eight.score' : 'today.eight.scoreToday', score);
      const praise = day.fresh && worthSaying(day.percentile);
      return {
        headline,
        headlineLabel: t('today.eight.seeAnswers', { headline }),
        line: praise
          ? t('today.eight.better', { share: (day.percentile ?? 0) / 100 })
          : nextEight(day.minutesLeft, 'shown', t),
        lineLabel: praise ? undefined : nextEight(day.minutesLeft, 'spoken', t),
        octo: t('today.octo.celebrates', {
          right: right.length,
          wrong: wrong.length,
          wrongOnes: list(wrong, t),
        }),
      };
    }
  }
}

function lineBefore(
  { type, counted, yesterday, offline }: Extract<Day, { state: 'before' }>,
  t: TFunction,
) {
  if (offline) return t('today.eight.kept');
  if (type === 'first_day') return t(counted ? 'today.eight.same' : 'today.eight.start');
  if (counted) return t('today.eight.ifYouWant');
  if (!yesterday) return undefined;
  const { percentile, correctCount: correct, questionCount: total } = yesterday;
  return worthSaying(percentile)
    ? t('today.eight.beat', { share: percentile / 100 })
    : t('today.eight.yesterday', { correct, total });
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

import { domainOf } from '../../../lib/domains';
import { type Day, moodAfter } from '../words';
import { heldSize } from './arm-geo';
import type { todayArt } from './today-art';

type Art = keyof typeof todayArt;
type Named<Prefix extends string> = Extract<Art, `${Prefix}${string}`>;

export interface Held {
  /** Nothing when the question's subject is not on the phone: an empty arm with its mark. */
  art?: Named<'held-'> | 'seabed-daily5';
  size: number;
  mark?: 'right' | 'next';
}

/** How Octo is drawn: arm by arm what it holds, in the order of the questions. */
export interface Octo {
  face: Named<'octo-face-'> extends `octo-face-${infer Face}` ? Face : never;
  /** Where the pupils look, in the picture's units. A face with closed eyes has none. */
  pupils?: readonly [number, number];
  /** The first arm is up, holding out the first question. */
  raised: boolean;
  held: readonly Held[];
}

const missed: Held = { art: 'held-missed', size: 0.8 };

const answered = (art: Held['art'], right: boolean): Held =>
  right ? { ...(art && { art }), size: heldSize.other, mark: 'right' } : missed;

function heldOf(domains: readonly string[]) {
  const papers = domains.map((domain) => domainOf(domain).category);
  return papers.map((paper, index): Named<'held-'> => {
    const again = papers.indexOf(paper) < index;
    return paper === 'science' && again ? 'held-science-2' : `held-${paper}`;
  });
}

/** Octo's face and what each arm holds, for where the player stands with today's eight. */
export function octoOf(day: Day): Octo {
  const octo = octoOfDay(day);
  if (!('challenge' in day) || !day.challenge) return octo;
  const face = moodAfter(day.challenge);
  return { ...octo, face, pupils: face === 'done' ? undefined : [0, 0] };
}

function faceBefore(day: Extract<Day, { state: 'before' }>): Octo['face'] {
  if (day.offline) return 'ready';
  if (day.type === 'first_day' || day.type === 'returning') return 'hello';
  if (day.counted || day.atRisk === true || day.froze === true) return 'ready';
  return day.type === 'regular' || day.type === undefined ? 'keen' : 'ready';
}

function octoOfDay(day: Day): Octo {
  switch (day.state) {
    case 'loading':
      return { face: 'wait', pupils: [0, -9], raised: false, held: [] };

    case 'failed':
      return { face: 'sorry', pupils: [0, 7], raised: false, held: [] };

    case 'warm_up':
      return {
        face: 'wake',
        pupils: [0, 5],
        raised: true,
        held: [{ art: 'seabed-daily5', size: heldSize.next }],
      };

    case 'before':
      return {
        face: faceBefore(day),
        pupils: [0, 0],
        raised: true,
        held: heldOf(day.domains).map((art, index) => ({
          art,
          size: index === 0 ? heldSize.next : heldSize.other,
        })),
      };

    case 'part': {
      const next = day.marks.length;
      const held = heldOf(day.domains).map((art, index): Held => {
        if (index === next) return { art, size: heldSize.next, mark: 'next' };
        const right = day.marks[index];
        return right === undefined ? { art, size: heldSize.other } : answered(art, right);
      });
      return { face: 'part', pupils: [-4, 8], raised: false, held };
    }

    case 'after': {
      const arts = day.domains.length < day.marks.length ? [] : heldOf(day.domains);
      const held = day.marks.map((right, index) => answered(arts[index], right));
      // Nobody knows yet who won.
      if (day.challengeWaits && day.sync !== 'failed')
        return { face: 'ready', pupils: [0, 0], raised: false, held };
      if (day.fresh) return { face: 'done', pupils: undefined, raised: false, held };
      return day.done
        ? { face: 'all', pupils: undefined, raised: false, held }
        : { face: 'ready', pupils: [0, 0], raised: false, held };
    }
  }
}

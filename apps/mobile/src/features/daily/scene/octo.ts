import { domainOf } from '../../../lib/domains';
import type { Day } from '../words';
import { heldSize } from './arm-geo';
import type { todayArt } from './today-art';

type Art = keyof typeof todayArt;
type Named<Prefix extends string> = Extract<Art, `${Prefix}${string}`>;

export interface Held {
  art: Named<'held-'>;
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

function heldOf(domains: readonly string[]) {
  const papers = domains.map((domain) => domainOf(domain).category);
  return papers.map((paper, index): Named<'held-'> => {
    const again = papers.indexOf(paper) < index;
    return paper === 'science' && again ? 'held-science-2' : `held-${paper}`;
  });
}

/** Octo's face and what each arm holds, for where the player stands with today's eight. */
export function octoOf(day: Day): Octo {
  switch (day.state) {
    case 'loading':
      return { face: 'wait', pupils: [0, -9], raised: false, held: [] };

    case 'failed':
      return { face: 'sorry', pupils: [0, 7], raised: false, held: [] };

    case 'before':
      return {
        face: day.offline ? 'ready' : day.type === 'first_day' ? 'hello' : 'keen',
        pupils: [0, 0],
        raised: true,
        held: heldOf(day.domains).map((art, index) => ({
          art,
          size: index === 0 ? heldSize.next : heldSize.other,
        })),
      };

    case 'part':
    case 'after': {
      const next = day.state === 'part' ? day.marks.length : undefined;
      const held = heldOf(day.domains).map((art, index): Held => {
        if (index === next) return { art, size: heldSize.next, mark: 'next' };
        const right = day.marks[index];
        if (right === undefined) return { art, size: heldSize.other };
        return right ? { art, size: heldSize.other, mark: 'right' } : missed;
      });
      if (day.state === 'part') return { face: 'part', pupils: [-4, 8], raised: false, held };
      return day.fresh
        ? { face: 'done', pupils: undefined, raised: false, held }
        : { face: 'ready', pupils: [0, 0], raised: false, held };
    }
  }
}

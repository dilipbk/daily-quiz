import { xboard, conditions, exploreShell, homeItems, skel, skChips, skLine, px } from './g-explore.mjs';

const blocks = (ctx) => `${skChips(ctx)}${skLine(ctx)}<!--msg--><div style="display: flex; gap: 12px">${skel(ctx, 150, 16, '164px')}${skel(ctx, 150, 16, '164px')}</div>${skLine(ctx)}<div style="display: flex; gap: 12px">${skel(ctx, 150, 16, '164px')}${skel(ctx, 150, 16, '164px')}</div>${skLine(ctx, '55%')}<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px">${skel(ctx, 148, 16)}${skel(ctx, 148, 16)}</div>`;
xboard({ n: 2, file: 'ds06-02-explore-conditions.dc.html', title: 'Explore home: conditions', short: 'Explore', reqs: 'EXP-01, EXP-05, OFF-06, OFF-07, §11.4',
  intro: 'What Explore shows while it loads, when it is slow, when it fails and when the phone is offline. The search bar and the tabs stay usable in every one: they are the way out.',
  notDrawn: 'Empty: n/a (board 1). An offline frame with the saved copy is drawn at the largest text; the others follow 1.1d’s layout.',
  rows: conditions({ n: 2, start: 1, screen: 'Explore home', shell: exploreShell, blocks, cached: homeItems, what: 'the Explore page', tabs: true,
    errTitle: 'Explore didn’t load', errBody: 'Check your connection, then try again.', banner: 'You’re offline. Showing Explore as you last saw it.',
    noneTitle: 'Explore needs a connection', noneBody: 'Today’s quizzes are saved on this phone and work offline.' }) });

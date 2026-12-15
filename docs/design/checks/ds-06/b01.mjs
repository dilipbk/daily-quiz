import { xboard, fr, Q, ALL, TREND, shelf, exploreShell, homeItems, filterRow, heading, grid, say, ann, button, LEGEND_FORMS } from './g-explore.mjs';

const chrome = exploreShell;
const home = (ctx) => chrome(ctx, homeItems(ctx));
const atGrid = (ctx) => chrome(ctx, [...(ctx.ax ? [] : shelf(ctx, 'Trending', TREND)), heading(ctx, 'Browse by category'), grid(ctx, ALL)], { full: true });
const picked = (ctx) => chrome(ctx, [filterRow(ctx, 'science', ALL, { an: 3 }), ann(ctx, 4, say(ctx, 'Science. 5 quizzes', { w: 600 })), ...shelf(ctx, 'New this week', [[Q.solar, 'new'], [Q.moon, 'progress'], [Q.stars, 'new']]), ...shelf(ctx, '5-minute quizzes', [[Q.planets, 'completed'], [Q.volcano, 'new']]), heading(ctx, 'Browse by category', { an: 5 }), grid(ctx, ALL)]);
const none = (ctx) => chrome(ctx, [filterRow(ctx, 'arts', ALL, { an: 3, scrolled: true }), ann(ctx, 4, say(ctx, 'No Arts & Literature quizzes in these collections yet.', { w: 600 })), ann(ctx, 5, button(ctx, 'Browse Arts & Literature', { variant: 'secondary', size: 'M' }), 'align-self: stretch'), heading(ctx, 'Browse by category', { an: 6 }), grid(ctx, ALL)]);

const common = {
  'Haptics and sound': '<b>selection</b> on a chip toggle and on a tile or card tap (DS-03 10.3, 11.1); the search bar and tabs: the platform’s own. No sound.',
  'Reduce Motion': 'No press scale: the 12% veil alone; chips cross-fade over 150 ms; the shelves change without a fade; pushes use the system cross-fade.',
  'Copy forms': LEGEND_FORMS + ' Collection names are titles from the catalogue (ADR 0114).',
};
const head = { n: 1, title: 'Explore home', short: 'Explore', reqs: 'EXP-01, EXP-02, EXP-04, §8.1, A11Y-01, A11Y-03',
  intro: 'The Explore tab (EXP-01): the native search bar, the interest chips, the three curated collections as sideways shelves, then the category grid in category colours. Collections come before the grid, so a shelf quiz is 3 taps from the tab (tab, card, Play) and a grid quiz 5 (tab, category, topic, quiz, Play) (plan q10, q15). The chips are DS-03 11.2’s single-select filter row: the player’s interests first, then the other domains; picking one filters the shelves to that domain, “All” clears it, the grid stays (owner, q2; ADR 0116). The catalogue’s quiz already carries its domain, so the app filters the shelves itself.',
  notDrawn: 'Empty: n/a. Every domain has topics in the code taxonomy (ADR 0114 d11) and a shelf with no live quiz collapses, so Explore is never empty. Loading, slow, error and offline are on board 2. Saved (EXP-08) and link previews (EXP-07) are V1.',
};
const rows = [
    { id: '1.1', title: 'Default', variants: 'L D HC AX', screen: home, machine: { screen: 'Explore home', state: 'default' },
      desc: 'All three shelves and the grid below them; the frame shows the first screenful and the page scrolls. Each shelf is QuizCard M tiles that scroll sideways, the third cut at the edge to show there is more; “See all” opens the collection (board 6). At the largest text a shelf becomes three QuizCard S rows and “See all” (q18), and the grid is one card to a row.',
      notes: {
        'Reading order': ['“Explore”, heading', '“Search quizzes and topics”, search field', '“Filter by category”, group: “All”, selected; then each domain, not selected', '“New this week”, heading; “See all, New this week”, button; each tile, one button (“The Solar System, Science, 8 questions, Medium. New.”)', '“Browse by category”, heading; each card, one button (“Science, 24 quizzes”)', 'Tabs: Explore, selected'],
        'Role, label, state': 'Tiles and cards are one button each, their parts hidden; chips are toggle buttons (aria-pressed). State in words: “New”, “In progress, 3 of 8 answered”, “Completed, 6 of 8 correct”.',
        'Focus and announcements': 'Focus starts on the heading when the tab opens. A sideways shelf is one stop per tile in order; swiping past the last tile moves to the next heading.',
        ...common,
        'Motion': 'Tiles and cards press with scale 0.98 and a 12% veil (instant); a tap pushes with the native stack transition. Shelves scroll with the platform’s fling.',
        'Taps': 'Explore tab to a quiz’s first question: 3 through a shelf (tab, tile, Play); 5 through the grid (tab, category, topic, quiz, Play); search 4 plus typing.',
        'Reach and targets': 'Tiles 164 × at least 150 dp, cards half the width less 12 dp and at least 148 dp high, chips 48 dp, all 8 dp or more apart. The search bar is at the top by the platform’s pattern; everything the thumb uses most (shelves, grid) is in the middle and lower screen.',
        'Tokens and components': 'Search bar 16.7 (surface.sunken), CategoryChip 11.2 (chip.default.*, chip.selected.*, brand; “All” surface.sunken), QuizCard M 10.4 (card.*, category.&lt;domain&gt;.fill / .onFill, StatusTag 10.7, ProgressBar), CategoryCard 11.4, tab bar 16.1.',
      } },
    { id: '1.2', title: 'Scrolled to the category grid', frames: [fr('1.2a', 'Light', 'L', atGrid), fr('1.2b', 'Dark', 'D', atGrid), fr('1.2c', 'High contrast', 'HC', atGrid), fr('1.2d', 'Largest text', 'AX', atGrid)], machine: { screen: 'Explore home', state: 'default' },
      desc: 'The same page scrolled: the end of the Trending shelf, then all eleven categories, two to a row, each in its paper with its icon and quiz count (11.4). A card opens its domain (board 3). At the largest text (1.2d, drawn to the end of the page) the grid is one column and a long name hyphenates rather than break inside a word.',
      notes: { 'Reading order': ['As 1.1, from “Trending”', '“Browse by category”, heading', 'The eleven cards, row by row, start to end: “Science, 24 quizzes” … “Entertainment, 22 quizzes”'], 'Role, label, state': 'Each card is one button: name and count. Icons are hidden.', 'Focus and announcements': 'None beyond the platform’s.', ...common, 'Motion': 'Press: scale 0.98 and a 12% veil of the ink (instant); the domain page pushes with the native stack transition.', 'Taps': 'Tab, category, topic, quiz, Play: 5.', 'Reach and targets': 'Cards 184 × 148 dp, 12 dp apart; at the largest text one column, full width, as tall as the name needs.', 'Tokens and components': 'CategoryCard 11.4: category.&lt;domain&gt;.fill, .onFill, border.strong in high contrast; radius cutPaperM; type title3, footnote. The 36 dp icon is the illustration slot (EXP-01): DS-12’s eleven domain illustrations take its place. Names hyphenate (Android hyphenationFrequency normal), never break inside a word.' } },
    { id: '1.3', title: 'An interest chip picked', variants: 'L D HC AX', screen: picked, machine: { screen: 'Explore home', state: 'filtered' },
      desc: 'Science picked (q2): the chip takes its paper, the brand edge and a tick; the line under the row says how many quizzes the shelves now hold; each shelf shows only its Science quizzes, and a shelf with none collapses (Trending here). The grid stays as it is. “All” clears the filter. The catalogue’s quiz carries its domain, so the app filters the shelves it has loaded; no new request.',
      notes: {
        'Reading order': ['“Explore”, heading', 'Search field', '“Filter by category”, group: “Science, selected”', '“Science. 5 quizzes”', 'Shelves, then the grid, as 1.1'],
        'Role, label, state': 'The picked chip reads “Science, selected”; “All” reads “All”, not selected.',
        'Focus and announcements': 'Focus stays on the chip; “Science. 5 quizzes” is announced politely (DS-03 11.2). The picked chip scrolls fully into view with the 16 dp gutter before it; at the largest text “All” scrolls off the start.',
        ...common,
        'Motion': 'The chip’s fill and edge fade in (fast), the tick scales 0.6 to 1 (snappy); the shelves swap with a cross-fade (fast).',
        'Taps': '1 to filter, 1 to clear (“All”).',
        'Reach and targets': 'Chips 48 dp, 8 dp apart; the row runs to the screen edge.',
        'Tokens and components': 'CategoryChip selected: chip.selected.bg (category.science.fill), chip.selected.text, a 3 dp brand edge and a brand tick disc; the result line footnote semibold in text.secondary.',
      } },
    { id: '1.4', title: 'A chip with no quiz on any shelf', variants: 'L D', screen: none, machine: { screen: 'Explore home', state: 'no-results' },
      desc: 'Arts & Literature picked (q2), and none of the three collections holds an Arts & Literature quiz: every shelf collapses, the line under the chips says so, and “Browse Arts & Literature” opens that domain (board 3) in one tap. The grid stays. The row has scrolled the picked chip to its start; “All” clears the filter.',
      notes: {
        'Reading order': ['“Explore”, heading', 'Search field', '“Filter by category”, group: “Arts & Literature, selected”', '“No Arts & Literature quizzes in these collections yet.”', '“Browse Arts & Literature”, button', '“Browse by category”, heading; the eleven cards', 'Tabs: Explore, selected'],
        'Role, label, state': 'The picked chip reads “Arts & Literature, selected”. The line is plain text; the button names the domain it opens.',
        'Focus and announcements': 'Focus stays on the chip; the line is announced politely in place of the count (DS-03 11.2).',
        ...common,
        'Motion': 'As 1.3: the shelves fade out (fast) and the line and button fade in where they were.',
        'Taps': '1 to filter; 1 more to the domain (Browse); 1 to clear (“All”).',
        'Reach and targets': 'Browse is a full-width 48 dp secondary button just under the chips; the grid below is unchanged.',
        'Tokens and components': 'CategoryChip selected (category.arts.fill), the line callout semibold in text.secondary, Button secondary M (button.secondary.*), CategoryCard 11.4.',
      } },
  ];
xboard({ ...head, file: 'ds06-01-explore-home-1.dc.html', rows: rows.slice(0, 2) });
xboard({ ...head, file: 'ds06-01-explore-home-2.dc.html', rows: rows.slice(2) });

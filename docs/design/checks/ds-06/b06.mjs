import { xboard, conditions, listShell, quizS, Q, emptyState, say, ann, skList, LIST_NOTES, LEGEND_FORMS } from './g-explore.mjs';

const shell = listShell('5-minute quizzes', { sub: '12 quizzes' });
const intro = (ctx) => ann(ctx, 2, say(ctx, 'Quick ones for a short break. Each takes about 5 minutes or less.'));
const items = (ctx) => [intro(ctx), quizS(ctx, Q.cats, 'new', { an: 3 }), quizS(ctx, Q.planets, 'completed'), quizS(ctx, Q.primes, 'completed'), quizS(ctx, Q.scores, 'new'), quizS(ctx, Q.moon, 'progress')];
const empty = (ctx) => listShell('New this week')(ctx, [emptyState(ctx, { title: 'Nothing new this week yet', body: 'New quizzes land here as they go live. Meanwhile, every category is open.', action: 'Browse categories', an: [2, 3, 4] })], { flex: true });
const bare = listShell('5-minute quizzes'), saved = (ctx, items, extra = {}) => (extra.banner && !extra.flex ? shell : bare)(ctx, items, extra);
const conds = (kinds, start) => conditions({ n: 6, start, tabs: true, screen: 'Collection', shell: saved, blocks: (ctx) => skList(ctx, 5), cached: items, what: 'the collection', kinds, cachedAX: false,
  errTitle: 'This collection didn’t load', errBody: 'Check your connection, then try again.', banner: 'You’re offline. Showing what was saved.', noneTitle: 'This collection needs a connection', noneBody: 'Today’s quizzes are saved on this phone and work offline.' });
const head = { title: 'Collection', short: 'Collection', reqs: 'EXP-01, EXP-05, §8.2, OFF-07',
  intro: '“See all” on a shelf opens its collection: the quizzes in the collection’s own order (ADR 0114), as QuizCard S rows, paged as board 5. The rules that fill “New this week”, “Trending” and “5-minute quizzes” have no ticket yet (q19, proposed).',
  notDrawn: 'No results: n/a, a collection has no search or filter of its own. Paging: as board 5.' };
xboard({ n: 6, file: 'ds06-06-collection-1.dc.html', ...head, rows: [
  { id: '6.1', title: 'Default', variants: 'L D HC AX', screen: (ctx) => shell(ctx, items(ctx)), machine: { screen: 'Collection', state: 'default' }, desc: '“5-minute quizzes”: its description, then its quizzes in the three card states.',
    notes: { ...LIST_NOTES, 'Reading order': ['“Back”; “5-minute quizzes”, heading; “12 quizzes”', 'The description', 'Each QuizCard S, one button', 'Tabs'], 'Role, label, state': 'Rows as DS-03 10.3.', 'Focus and announcements': 'Focus starts on Back.', 'Taps': 'Explore, See all, quiz, Play: 4 (or 3 straight from the shelf).', 'Copy forms': LEGEND_FORMS, 'Tokens and components': 'Native header 16.2, QuizCard S 10.3, text.secondary description.' } },
  { id: '6.2', title: 'Empty collection', variants: 'L D', screen: empty, machine: { screen: 'Collection', state: 'empty' }, desc: 'No quiz in “New this week” is live (a retired quiz leaves every list, ADR 0114 d1). On Explore the shelf collapses; reached from an old screen or a link, the page says so and points to the categories.',
    notes: { ...LIST_NOTES, 'Reading order': ['Header', '“Nothing new this week yet”, heading', 'The line', '“Browse categories”, button', 'Tabs'], 'Role, label, state': 'The title is a heading; the mascot is decorative.', 'Focus and announcements': 'Focus starts on Back.', 'Taps': 'Browse categories: 1, to Explore scrolled to the grid (1.2).', 'Copy forms': 'No invented scarcity: it says what will happen, not “check back soon!”.', 'Tokens and components': 'EmptyState 13.8.' } },
  ...conds(['loading'], 3)] });
xboard({ n: 6, file: 'ds06-06-collection-2.dc.html', ...head, rows: conds(['slow', 'error', 'offline', 'offlineEmpty'], 4) });

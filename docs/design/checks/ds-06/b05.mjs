import { xboard, conditions, listShell, quizS, Q, button, say, ann, skRow, skList, offlineBanner, loading, LIST_NOTES } from './g-explore.mjs';

const shell = listShell('Space', { sub: 'Science' });
const tail = [Q.stars, { ...Q.moon, t: 'Mars in Pictures' }, { ...Q.planets, t: 'Comets', diff: 'Easy' }];
// The list scrolled to its end: the last rows, then what the end of the list says.
const end = (ctx, after, o = {}) => shell(ctx, [...tail.map((x, i) => quizS(ctx, x, i === 1 ? 'completed' : 'new', { an: i ? 0 : 2 })), ann(ctx, 3, after)], o);
const next = (ctx) => end(ctx, loading(ctx, `${skRow(ctx)}${skRow(ctx)}`));
const failed = (ctx) => end(ctx, `<div style="display: flex; flex-direction: column; gap: 4px; padding: 8px 0">${say(ctx, 'Couldn’t load more quizzes.', { color: 'text.primary' })}${button(ctx, 'Try again', { variant: 'tertiary', start: true })}</div>`);
const done = (ctx) => end(ctx, `<div role="status" style="padding: 16px 0">${say(ctx, 'That’s all 14 quizzes in Space.')}</div>`);
const offEnd = (ctx) => end(ctx, `<div style="display: flex; flex-direction: column; gap: 4px; padding: 8px 0">${say(ctx, 'Connect to load more quizzes.', { color: 'text.primary' })}</div>`, { banner: offlineBanner(ctx, 'You’re offline. Showing what was saved.') });
const N = (o) => ({ ...LIST_NOTES, 'Copy forms': '“That’s all 14 quizzes in Space.” / “That’s the 1 quiz in Space.” (Intl plural rules).', 'Tokens and components': 'QuizCard S 10.3, Skeleton 13.7, Button tertiary.', ...o });
const paging = [
  { id: '5.2', title: 'Next page loading', variants: 'L D', screen: next, machine: { screen: 'Topic', state: 'loading' }, desc: 'Scrolled near the end of what is loaded: the next page is asked for before the player reaches it, with the cursor of the last page (EXP-05). Two skeleton rows hold its place.',
    notes: N({ 'Reading order': ['The last rows', '“Loading”, progress indicator, busy'], 'Role, label, state': 'The skeleton rows are one progress indicator, “Loading”.', 'Focus and announcements': 'None; new rows land under the last one and focus stays.', 'Motion': 'The rows pulse; new rows cross-fade in (fast). FE-14: a virtualized list (FlashList) asks for the next page about one screen before the end.', 'Taps': 'None.' }) },
  { id: '5.3', title: 'Next page failed', variants: 'L D', screen: failed, machine: { screen: 'Topic', state: 'error' }, desc: 'The next page failed. The rows already loaded stay; an inline line and Try again sit where the next page would be. Nothing else on the screen changes.',
    notes: N({ 'Reading order': ['The last rows', '“Couldn’t load more quizzes.”', '“Try again”, button'], 'Role, label, state': 'Text and a button.', 'Focus and announcements': '“Couldn’t load more quizzes.” is announced politely once; focus does not move.', 'Haptics and sound': '<b>selection</b> on the tertiary Try again (proposed, 13.1).', 'Taps': 'Try again: 1.' }) },
  { id: '5.4', title: 'End of the list', variants: 'L D', screen: done, machine: { screen: 'Topic', state: 'end' }, desc: 'Every page is loaded: one quiet line says so, so the player knows nothing more is coming.',
    notes: N({ 'Reading order': ['The last rows', '“That’s all 14 quizzes in Space.”'], 'Role, label, state': 'Text.', 'Focus and announcements': 'None.', 'Taps': 'None.' }) },
  { id: '5.5', title: 'Offline: the saved pages, then “Connect to load more”', variants: 'L D', screen: offEnd, machine: { screen: 'Topic', state: 'offline' }, desc: 'Offline after two pages loaded: they stay readable under the banner (OFF-07); at their end one line says what is needed for more. When the connection returns the next page loads by itself.',
    notes: N({ 'Reading order': ['Header', '“You’re offline. Showing what was saved.”, status', 'The saved rows', '“Connect to load more quizzes.”', 'Tabs'], 'Role, label, state': 'Banner: status; the line: text.', 'Focus and announcements': 'The banner is announced politely once. No request is made while offline.', 'Taps': 'A row still opens its saved detail (board 12, offline).', 'Tokens and components': 'OfflineBanner 13.5, QuizCard S 10.3.' }) },
];
const intro = 'Lists are virtualized and scroll without end, a page at a time with a cursor (EXP-05). These are the states of the topic list (board 4); the domain, collection and search lists page the same way.';
const notDrawn = 'Empty and no results: board 4.';
xboard({ n: 5, file: 'ds06-05-topic-paging-1.dc.html', title: 'Topic list: first load and paging', short: 'Space', reqs: 'EXP-05, §11.4', intro, notDrawn,
  rows: [...conditions({ n: 5, start: 1, tabs: true, screen: 'Topic', shell, blocks: (ctx) => skList(ctx, 6), what: 'the quiz list', kinds: ['loading'] }), ...paging] });
xboard({ n: 5, file: 'ds06-05-topic-paging-2.dc.html', title: 'Topic list: slow, error, offline', short: 'Space', reqs: 'EXP-05, OFF-06, OFF-07, §11.4', intro, notDrawn,
  rows: conditions({ n: 5, start: 6, tabs: true, screen: 'Topic', shell, blocks: (ctx) => skList(ctx, 6), what: 'the quiz list', kinds: ['slow', 'error', 'offlineEmpty'], errTitle: 'Space didn’t load', errBody: 'Check your connection, then try again.', noneTitle: 'Space needs a connection', noneBody: 'Today’s quizzes are saved on this phone and work offline.' }) });

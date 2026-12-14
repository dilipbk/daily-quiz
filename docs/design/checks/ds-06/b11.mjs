import { xboard, fr, detailShell, detailItems, segmented, modeLine, button, say, ann, Q, MODES } from './g-explore.mjs';

const x = Q.solar;
const challenge = (ctx, an) => ann(ctx, an, button(ctx, 'Challenge a friend', { variant: 'secondary', icon: 'bolt' }));
// At the largest text only the primary stays pinned; the secondary, then the mode, end the page just above it.
const mode = (ctx, line = true) => `${segmented(ctx, MODES, 0, { label: 'Play mode', an: 7 })}${line ? modeLine(ctx) : ''}`;
const pinNew = (ctx) => ctx.ax ? ann(ctx, 8, button(ctx, 'Play quiz', { icon: 'play' })) : `${mode(ctx)}${ann(ctx, 8, button(ctx, 'Play quiz', { icon: 'play' }))}${challenge(ctx, 9)}`;
const pinProg = (ctx) => ctx.ax ? ann(ctx, 7, button(ctx, 'Continue quiz', { icon: 'play' })) : `${ann(ctx, 7, button(ctx, 'Continue quiz', { icon: 'play' }))}${challenge(ctx, 8)}`;
// A completed quiz replays as Practice (PLAY-02): its own mode, so no Standard or Relaxed choice.
const pinDone = (ctx) => `${say(ctx, 'Timed. Half XP.', { tok: 'footnote' })}${ann(ctx, 7, button(ctx, 'Practice', { icon: 'reload' }))}${challenge(ctx, 8)}`;
const above = { new: (ctx) => [challenge(ctx, 9), mode(ctx)], progress: (ctx) => [challenge(ctx, 8)], completed: () => [] };
const LONG = 'Eight planets, one star and a lot of empty space. This quiz walks out from the Sun: the rocky inner planets, the asteroid belt, the gas giants and the ice giants, then past Neptune to the dwarf planets. Expect questions on size, distance and what each world is made of, a picture round of planets seen from their moons, and one on putting the planets in order. No telescope needed.';
const scr = (st, pin, o) => (ctx) => detailShell(ctx, [...detailItems(ctx, x, st, o), ...(ctx.ax ? above[st](ctx) : [])], { pinned: pin(ctx), full: true });
const C = {
  'Role, label, state': 'The title is the page’s heading; the facts a list labelled “About this quiz”; the cover band and icons are decorative. The play mode is a radio group, “Play mode”.',
  'Haptics and sound': '<b>tap</b> on Play quiz, Continue quiz and Practice; the segmented control and the menu: the platform’s own. No sound.',
  'Motion': 'Pushes in with the native stack transition. Play shows its spinner (12.5), then DS-04’s session loading board takes over.',
  'Reduce Motion': 'The system cross-fade for the push; the spinner is replaced by “Starting…” text.',
  'Layout': 'The page has a bottom inset as tall as the pinned bar, so its last item scrolls clear of the bar and nothing is ever drawn under it. Largest-text frames are drawn to the true end of the page; the dashed line marks one screen.',
  'Reach and targets': 'The pinned bar holds the play mode (segments drawn 40 dp tall, each with a 48 dp touch target, the Material minimum), the primary and the secondary, all at least 48 dp, in the lower half where the thumb rests (rule 1.6, measured below); Back and the menu 48 dp at the top. At the largest text only the primary stays pinned, so the page keeps most of the screen; Challenge a friend, then the play mode (radio rows, 16.6), end the page just above it, so in focus order the mode comes straight before the primary.',
  'Copy forms': '“8 questions” / “1 question”; “About 3 minutes” / “About 1 minute” (Intl plural rules). Question types in player words (q4).',
  'Tokens and components': 'Cover band in category.science.fill / .onFill (cover is null, ADR 0114 d4; CT-05), title1, body in text.secondary, StatusTag and ProgressBar 10.7, segmented control 16.6 (surface.sunken, border.strong), Button L primary and secondary, native menu 16.4 (Share quiz, Report a problem).',
};
const RO = (pin) => ['“Back”, button; “More options”, button', '“Science · Space”', '“The Solar System”, heading', 'The description', '“About this quiz”, list: questions, duration, difficulty, question types', ...pin];
const head = { n: 11, title: 'Quiz detail', short: 'Quiz detail', reqs: 'PLAY-01, PLAY-02, CHL-01, §8.2, A11Y-01, A11Y-03, A11Y-07',
  intro: 'Quiz detail (PLAY-01): cover, domain and topic, title, description, question count, duration, difficulty and question types. Play is the primary, Challenge a friend the secondary (its send flow is DS-07’s, q9). Creator and rating are not shown at MVP: they come in V1 with creator tools (owner, q1, ADR 0116). The play mode is chosen here on a first play, Standard by default, Relaxed beside it; a completed quiz replays as Practice, its own mode, for half XP (PLAY-02, q8).',
  notDrawn: 'Loading, slow, error, not available, starting and offline: board 12. Empty and no results: n/a, a quiz always has its facts. The menu open (16.4) is DS-03’s.' };
xboard({ ...head, file: 'ds06-11-quiz-detail-1.dc.html', rows: [
  { id: '11.1', title: 'New', variants: 'L D HC AX', screen: scr('new', pinNew), machine: { screen: 'Quiz detail', state: 'default' }, desc: 'Never played. The pinned bar: the play mode (Standard selected, its meaning in one line), Play quiz, Challenge a friend. At accessibility text sizes the timer setting defaults to Untimed (ADR 0115), so the mode’s line says “No clock at this text size. Faster correct answers still earn bonus points.” (11.1d); Standard still scores against its limit (D13).',
    notes: { ...C, 'Reading order': RO(['“Play mode”, radio group: “Standard, selected, 1 of 2”, “Relaxed, 2 of 2”', 'The mode’s line', '“Play quiz”, button', '“Challenge a friend”, button']), 'Focus and announcements': 'Focus starts on Back after the push. Changing the mode reads the new line. At the largest text the order is the facts, Challenge a friend, the play mode, then Play quiz: the mode stays next to the primary.', 'Taps': 'From a shelf: tab, tile, Play quiz: 3.' } },
  { id: '11.2', title: 'In progress', variants: 'L D HC AX', screen: scr('progress', pinProg), machine: { screen: 'Quiz detail', state: 'in-progress' }, desc: 'Started and left. “In progress”, “3 of 8 answered” and the bar; the primary is Continue quiz, which resumes in the mode it began in, so there is no mode choice.',
    notes: { ...C, 'Reading order': RO(['“In progress. 3 of 8 answered, open until you finish.”', '“Continue quiz”, button', '“Challenge a friend”, button']), 'Focus and announcements': 'As 11.1.', 'Taps': 'Continue quiz: 1 to the next question.' } },
] });
xboard({ ...head, file: 'ds06-11-quiz-detail-2.dc.html', rows: [
  { id: '11.3', title: 'Completed: Practice', variants: 'L D HC', screen: scr('completed', pinDone), machine: { screen: 'Quiz detail', state: 'completed' }, desc: 'Played before: the score in words, then Practice as the primary (PLAY-02: Practice is the replay of a completed quiz). There is no Standard or Relaxed choice; the line above says what Practice is: “Timed. Half XP.” A replayed daily earns no XP and says “Timed. No XP.” instead (DLY-03). At accessibility text sizes the line reads “Half XP. No clock at this text size.” (ADR 0115); both forms are in copy.tsv, not drawn.',
    notes: { ...C, 'Reading order': RO(['“You got 6 of 8 correct”', '“Timed. Half XP.”', '“Practice”, button', '“Challenge a friend”, button']), 'Focus and announcements': 'As 11.1.', 'Copy forms': C['Copy forms'] + ' “Timed. Half XP.” / “Timed. No XP.” for a daily.', 'Taps': 'Practice: 1.' } },
  { id: '11.4', title: 'Long description (the densest)', frames: [fr('11.4a', 'Largest text', 'AX', scr('new', pinNew, { desc: LONG }))], machine: { screen: 'Quiz detail', state: 'default' }, desc: 'A 400-character description (the contract allows 500) at the largest text, drawn to the true end of the page: it wraps in full, never truncated; Challenge a friend, the play mode and its line end the page above the pinned Play quiz, clear of it.',
    notes: { ...C, 'Reading order': RO(['As 11.1']), 'Focus and announcements': 'As 11.1.', 'Taps': 'As 11.1.' } },
] });

import { board, offlineBanner, button, ty, esc } from './lib.mjs';
import { screen, dailyCard, sectionTitle, daily5, goal, ann, skel, LEGEND_FORMS } from './g-today.mjs';

const say = (ctx, t) => `<p style="margin: 0; ${ty(ctx, 'callout', { w: 600 })} color: ${ctx.c('text.primary')}">${esc(t)}</p>`;
const blocks = (ctx, mid = '') => [`<div role="progressbar" aria-busy="true" aria-label="Loading" style="display: flex; flex-direction: column; gap: 12px">${ann(ctx, 4, skel(ctx, 268, 28))}${mid}${skel(ctx, 22, 8, '40%')}${skel(ctx, 72, 20)}${skel(ctx, 72, 20)}</div>`];
const loading = (ctx) => screen(ctx, {}, blocks(ctx));
const slow3 = (ctx) => screen(ctx, {}, blocks(ctx, ann(ctx, 5, say(ctx, 'Loading…'))));
const slow6 = (ctx) => screen(ctx, {}, blocks(ctx, ann(ctx, 5, say(ctx, 'Still loading. Check your connection.')) + ann(ctx, 6, button(ctx, 'Try again', { variant: 'tertiary', start: true }))));
const failed = (ctx) => screen(ctx, {}, [ann(ctx, 4, dailyCard(ctx, 'error', { an: [0, 5] })), sectionTitle(ctx, 'More for today'), daily5(ctx, 6), goal(ctx, 7, 0)]);
const offline = (ctx) => screen(ctx, {}, [ann(ctx, 5, dailyCard(ctx, 'available', { an: [0, 6] })), sectionTitle(ctx, 'More for today'), daily5(ctx, 7), goal(ctx, 8, 0)], { banner: ann(ctx, 4, offlineBanner(ctx)) });
const offlineNone = (ctx) => screen(ctx, {}, [ann(ctx, 5, dailyCard(ctx, 'error', { an: [0, 6], message: 'Today’s quiz isn’t on this phone yet. Connect to the internet to get it.' })), sectionTitle(ctx, 'More for today'), goal(ctx, 7, 0)], { banner: ann(ctx, 4, offlineBanner(ctx, 'You’re offline. Connect to get today’s quizzes.')) });
const fr = (id, label, v, s) => ({ id, label, v, screen: s });

board({ n: 5, file: 'ds04-05-today-conditions.dc.html', title: 'Today: conditions', short: 'Today', reqs: '§9.1, §15.2, DLY-07, OFF-01, OFF-06, OFF-07, EXP-05, A11Y-01, A11Y-03, A11Y-04',
  intro: 'Today when the content is not there yet, or cannot come. The header is always real: the title and the date need no network. Today’s query cache is restored before the first render (OFF-07), so the skeleton shows only when the device holds nothing for today, such as a first launch or a new date without a prefetch. Each module loads and fails alone; one failure never empties the screen.',
  notDrawn: 'Empty: board 1, row 1.2. A result that has not synced: board 3. The session’s own loading and error: board 7. High contrast for loading and offline is met through the token check (design standards 1.2): the skeleton gains a 2 px border.strong edge and the banner uses banner.offline tokens.',
  rows: [
    { id: '5.1', title: 'Loading', variants: 'L D', screen: loading,
      desc: 'The skeleton stands in within 100 ms (§15.2): blocks in the shape of the daily card, a section title and two module cards, so nothing jumps when the content lands. The streak chip shows the last known count from the device.',
      notes: {
        'Reading order': ['“Today”, heading; then “Sunday, December 13”', '“Streak: 12 days. Not played yet today.”, button', '“Profile”, button', '“Loading”, progress indicator, busy; the blocks are hidden', 'Tabs: Today (selected), Explore, Compete, Profile'],
        'Role, label, state': 'The skeleton is one progress indicator named “Loading”. The tabs work while it shows.',
        'Focus and announcements': 'When the content lands, focus stays where it was; nothing is announced.',
        'Haptics and sound': 'None.',
        'Motion': 'Trigger: Today opens with no data yet. The blocks’ opacity pulses from 0.6 to 1 and back (slow each way) while loading: one of the few things that may loop (rule 3.6). Content replaces them with a cross-fade (fast).',
        'Reduce Motion': 'Still blocks at full opacity; content fades in over 150 ms.',
        'Taps': 'None until the content lands; the tabs take 1.',
        'Reach and targets': 'No targets in the skeleton. The blocks have the heights of what they stand for: 268, 72 and 72 dp.',
        'Tokens and components': 'Skeleton (13.7): skeleton.bg; radius cutPaper for the card block, sm for the line, cutPaperM for the modules.',
      } },
    { id: '5.2', title: 'Slow: after 3 s and after 6 s', frames: [fr('5.2a', 'Light · 3 s', 'L', slow3), fr('5.2b', 'Dark · 3 s', 'D', slow3), fr('5.2c', 'Light · 6 s', 'L', slow6), fr('5.2d', 'Dark · 6 s', 'D', slow6)],
      desc: 'After 3 s a line under the first block says “Loading…”. After 6 s it says what the player can do and offers “Try again” as a tertiary. At 10 s, the request’s timeout, the skeleton hands over to the error of 5.3. The line takes its place from the start of 3 s and the blocks below move once.',
      notes: {
        'Reading order': ['Header, as 5.1', '“Loading”, then at 6 s “Still loading”, progress indicator, busy', 'The line: “Loading…”, then “Still loading. Check your connection.”', '“Try again”, button (from 6 s)', 'Tabs'],
        'Role, label, state': 'While a retry runs the button reads “Try again, busy”, and a second tap does nothing (duplicate and retry).',
        'Focus and announcements': '“Still loading. Check your connection.” is announced politely, once. At the hand-over to 5.3, focus moves to the daily card’s text.',
        'Haptics and sound': 'Try again: selection. No sound.',
        'Motion': 'Trigger: 3 s without data. The line fades in (opacity, fast). The pulse continues.',
        'Reduce Motion': 'The line appears without a fade; the blocks stand still.',
        'Taps': '1 to retry.',
        'Reach and targets': 'Try again 48 high, start-aligned, 12 dp under the line.',
        'Tokens and components': 'As 5.1; the line is callout 600 in text.primary; Button tertiary (13.1).',
      } },
    { id: '5.3', title: 'Today’s quiz could not load', variants: 'L D AX', screen: failed,
      desc: 'The Global Daily’s request failed or timed out (map decision D5). The error stays inside the daily card, in words, with the one thing to do; the modules that did load stay playable. “Try again” is Today’s primary. It returns the card to its skeleton and then to the daily or to this state.',
      notes: {
        'Reading order': ['Header, as 5.1', '“Today’s quiz. We couldn’t load today’s quiz. Check your connection and try again.”, one item in the group “Today’s quiz”', '“Try again”, button', '“More for today”, heading; “Play Daily 5. 5 questions picked for you, about 1 minute.”, button', '“Daily goal. 0 of 50 XP today.”, button', 'Tabs'],
        'Role, label, state': 'While retrying: “Trying again, busy”, drawn by the button’s loading state (13.1); a second tap does nothing. The sad mascot is hidden.',
        'Focus and announcements': 'When the state appears the card’s text is announced: “We couldn’t load today’s quiz. Check your connection and try again.” Focus moves to it only if it was inside the skeleton.',
        'Haptics and sound': 'Try again: tap. No error haptic: nothing the player did went wrong.',
        'Motion': 'Trigger: the request fails or times out. The card’s content fades in (opacity, base). Trigger: a tap on “Try again”: the spinner turns once per 1000 ms (motion.spin).',
        'Reduce Motion': 'Fade of 150 ms. The spinner stands still and its opacity goes from 1 to 0.6 and back once per 1000 ms.',
        'Taps': '1 to retry. 1 to Daily 5: the player is never left with nothing to play.',
        'Reach and targets': 'Try again 332 × 56. At the largest size it sits directly under the title, inside the first screen.',
        'Copy forms': LEGEND_FORMS,
        'Tokens and components': 'DailyCard error (10.1) with ErrorState’s words (13.9): category.science.fill and onFill, Mascot sad (64), Button on paper.',
      } },
    { id: '5.4', title: 'Offline, with today’s quizzes on the phone', variants: 'L D AX', screen: offline,
      desc: 'The device is offline and the dailies were prefetched (DLY-07, OFF-01). The banner says so under the header and pushes the content down; it blocks nothing (OFF-06). At the largest text size it wraps and grows with the text (5.4d). Both dailies play in full offline and their results wait in the outbox (board 3, row 3.2). “Your turn” collapses: a challenge needs the network to open.',
      notes: {
        'Reading order': ['Header, as 5.1', '“You’re offline. Today’s quizzes are on this phone.”, status, one stop', '“Today’s quiz. Science and 4 more subjects. 8 questions, about 2 minutes.”, one item', '“Play today’s quiz”, button', '“More for today”, heading; “Play Daily 5…”, button', '“Daily goal. 0 of 50 XP today.”, button', 'Tabs'],
        'Role, label, state': 'The banner is a status and a focus stop, not a control; it cannot be dismissed while offline (13.5). At accessibility sizes it holds one word, “Offline”.',
        'Focus and announcements': 'The banner is announced once, politely, when it appears. When the connection returns it leaves at once; focus, if it was on it, moves to the heading.',
        'Haptics and sound': 'Play today’s quiz: tap. The banner: none.',
        'Motion': 'Trigger: the device goes offline, or comes back. The banner grows in and fades (scaleY of a clipping layer and opacity, base) and leaves the same way.',
        'Reduce Motion': 'The banner fades over 150 ms and the content changes place without moving.',
        'Taps': '1 to the first question, as online.',
        'Reach and targets': 'As board 1, row 1.1. The banner is 34 dp high and takes no touch.',
        'Copy forms': LEGEND_FORMS,
        'Tokens and components': 'OfflineBanner (13.5): banner.offline.bg, banner.offline.text; DailyCard available; module cards.',
      } },
    { id: '5.5', title: 'Offline, with nothing prefetched', variants: 'L D', screen: offlineNone,
      desc: 'The device is offline and holds no quiz for today, such as a first day opened without a connection. The card says what is true and what to do; “Try again” checks once more and is the primary. The banner changes its words, because the usual line would not be true here. Daily 5 collapses with nothing to show; the goal ring needs no network.',
      notes: {
        'Reading order': ['Header, as 5.1', '“Offline. Connect to get today’s quizzes.”, status, one stop', '“Today’s quiz. Today’s quiz isn’t on this phone yet. Connect to the internet to get it.”, one item', '“Try again”, button', '“More for today”, heading; “Daily goal. 0 of 50 XP today.”, button', 'Tabs'],
        'Role, label, state': 'As 5.3 and 5.4. When the connection returns the app fetches by itself, the card goes to its skeleton and then to available; the player does not need to tap.',
        'Focus and announcements': 'When the daily arrives: “Today’s quiz is ready.”, announced politely, once.',
        'Haptics and sound': 'As 5.3.',
        'Motion': 'As 5.3 and 5.4.',
        'Reduce Motion': 'As 5.3 and 5.4.',
        'Taps': '1 to retry. Explore’s cached quizzes are 1 tap away on the tab bar.',
        'Reach and targets': 'As 5.3.',
        'Tokens and components': 'As 5.3 and 5.4.',
      } },
  ] });

import { bd, empty, button, ann, offlineBanner } from './g-settings.mjs';
import { sess } from '../ds-04/g-frame.mjs';
import { results } from '../ds-04/g-results.mjs';

const N = {
  'Role, label, state': 'The heading is the screen’s title; the line is text; Update Octoday is a button. The mascot is hidden. Nothing else is on the screen: no header, no tab bar, no Back.',
  'Focus and announcements': 'Focus moves to the heading when the screen takes over, and it is announced. Android Back does nothing here (the screen cannot be dismissed); a second Back may leave the app, as on any root screen.',
  'Haptics and sound': 'None: an update is not an event to celebrate or warn about.',
  'Motion': 'The screen cross-fades in over Today (base, gentle).',
  'Reduce Motion': 'Appears without fading.',
  'Reach and targets': 'Update Octoday 56 dp, full width, pinned at the foot, in the thumb zone. iPhone 390 × 844: the button sits at about 760 pt.',
  'Tokens and components': 'EmptyState layout 13.8 with Mascot 15.1 (idle), Button L primary 13.1, OfflineBanner 13.5; bg, text.primary, text.secondary.',
};
const BODY = 'This version of Octoday can’t connect to our servers any more. Update to keep playing. Your progress is saved.';
const take = (ctx, o = {}) => ({ top: o.banner ?? '', body: empty(ctx, { title: 'Time to update Octoday', body: BODY, an: [1, 2] }), pinned: ann(ctx, 3, button(ctx, 'Update Octoday')), barBg: ctx.c('bg') });

const B = { n: 20, file: 'ds07-20-forced-update.dc.html', title: 'Forced update', short: 'Forced update', reqs: '§21.2, /config minAppVersion and updateUrl (ADR 0024), q19, OFF-03, A11Y-01, A11Y-07',
  intro: 'When the app is below `/config`’s `minAppVersion`, this screen takes over at the next safe moment: never during a quiz or its results (§21.2). It goes by the last config the device saw, offline too. Update Octoday opens the server’s `updateUrl`, or the Play Store. Sync keeps running underneath, so the copy can promise that progress is saved (q19; FE-21 confirms).',
  notDrawn: 'A soft “update available” prompt: not in the MVP (only the forced one, §21.2). The store page: the system’s. iPhone: with the iOS phase.',
};
const R = [
  { id: '20.1', title: 'The takeover', variants: 'L D HC AX', screen: (ctx) => take(ctx),
    desc: 'One message and one action. It says what is happening, what to do, and what is not lost (q19), with no blame and no version numbers. It cannot be dismissed: the old version can no longer work with the server.',
    notes: { 'Reading order': ['“Time to update Octoday”, heading (focus moves here)', 'The line, ending “Your progress is saved.”', '“Update Octoday”, button'], ...N, 'Taps': '1, then the store’s Update.', 'Copy forms': 'No variable.' } },
  { id: '20.2', title: 'Offline: it still shows, from the last config', variants: 'L D', screen: (ctx) => take(ctx, { banner: offlineBanner(ctx, 'You’re offline. Connect to update.') }),
    desc: 'The last config the device saw said this version is too old, so the screen shows offline too (§21.2). The banner says what is needed. Update Octoday stays enabled: the store shows its own offline message, and the button works the moment the connection returns. Results played before the takeover wait in the outbox.',
    notes: { 'Reading order': ['“You’re offline. Connect to update.” (status)', 'As 20.1'], ...N, 'Taps': 'As 20.1, once online.', 'Copy forms': 'No variable.' } },
  { id: '20.3', title: 'It waits for a quiz and its results, then takes over at Today', frames: [{ id: '20.3a', v: 'L', label: 'Light: a quiz in progress', screen: (ctx) => sess(ctx, 1) }, { id: '20.3b', v: 'D', label: 'Dark: its results', screen: (ctx) => results(ctx) }],
    desc: 'A config that arrives during a quiz changes nothing on screen: the player finishes the quiz (20.3a) and its results (20.3b), and the result is saved and queued as always. When the results close, the app goes to Today and the takeover (20.1) replaces it. A cold start below the version shows it at once.',
    notes: { 'Reading order': ['The quiz and the results read as DS-04 draws them; nothing is added'], ...N, 'Focus and announcements': 'Nothing is announced during the quiz or the results. At Today, as 20.1.', 'Taps': 'None added.', 'Copy forms': 'No variable.', 'Tokens and components': 'DS-04’s session (board 8) and results (board 17), unchanged.' } },
];
bd({ ...B, rows: R });

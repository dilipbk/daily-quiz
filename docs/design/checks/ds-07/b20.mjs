import { bd, empty, button, ann, offlineBanner, p } from './g-settings.mjs';
import { sess } from '../ds-04/g-frame.mjs';
import { results } from '../ds-04/g-results.mjs';

// DS-04's results under a pending update: no Up next, Next quiz or Challenge a friend; the update is the primary. Review answers and Share result stay.
const pending = (ctx) => { const r = results(ctx), cf = button(ctx, 'Challenge a friend', { variant: 'tertiary' });
  if (!r.body.includes(cf)) throw new Error('results markup changed');
  return { ...r, body: r.body.replace(cf, ''), pinned: p(ctx, 'An update is ready. Your result is saved.', { tok: 'footnote' }) + button(ctx, 'Update to keep playing') }; };

const N = {
  'Role, label, state': 'The heading is the screen’s title; the line is text; Contact support and Update Octoday are buttons. The mascot is hidden. Nothing else is on the screen: no header, no tab bar, no Back.',
  'Focus and announcements': 'Focus moves to the heading when the screen takes over, and it is announced. Android Back (button or gesture) leaves the app at once, as on any root screen; the takeover is there when the player returns (20.4).',
  'Haptics and sound': 'tap on Update Octoday, the primary; selection on Contact support (DS-03 decision 15). No sound: an update is not an event to celebrate or warn about.',
  'Motion': 'The screen cross-fades in over Today (base, gentle).',
  'Reduce Motion': 'Appears without fading.',
  'Reach and targets': 'Update Octoday 56 dp, full width, pinned at the foot, in the thumb zone; Contact support 48 dp, pinned just above it. iPhone 390 × 844: the button sits at about 760 pt.',
  'Longer strings': 'Checked at 40% longer: the heading and the line wrap in the centred column, which scrolls above the pinned button at the largest text; both buttons wrap their labels.',
  'Tokens and components': 'EmptyState layout 13.8 with Mascot 15.1 (idle), Button L primary 13.1, Button tertiary 13.1, OfflineBanner 13.5; bg, text.primary, text.secondary.',
};
const BODY = 'This version of Octoday can’t connect to our servers any more. Update to keep playing. Your progress is saved.';
// Contact support opens the mail app to support@octoday.app with the version and update ID filled in (SAFE-04): the way out when the update can't be had.
const take = (ctx, o = {}) => ({ top: o.banner ?? '', body: empty(ctx, { title: 'Time to update Octoday', body: BODY, an: [1, 2] }), pinned: ann(ctx, 3, button(ctx, 'Contact support', { variant: 'tertiary' })) + ann(ctx, 4, button(ctx, 'Update Octoday')), barBg: ctx.c('bg'), layer: o.layer });
// Board furniture: where the system Back goes (20.4).
const back = (ctx) => `<div data-layer data-furniture style="position: absolute; left: 8px; top: 24px; z-index: 10; padding: 2px 6px; border: 1px dashed ${ctx.dark ? '#FB923C' : '#C2410C'}; background: ${ctx.c('bg')}; color: ${ctx.dark ? '#FB923C' : '#C2410C'}; font-family: Inter, sans-serif; font-size: 11px; font-weight: 700">‹ SYSTEM BACK · leaves the app; the takeover is there on return</div>`;

const B = { n: 20, file: 'ds07-20-forced-update.dc.html', title: 'Forced update', short: 'Forced update', reqs: '§21.2, /config minAppVersion and updateUrl (ADR 0024), q19, OFF-03, A11Y-01, A11Y-07',
  intro: 'When the app is below `/config`’s `minAppVersion`, this screen takes over at the next safe moment: never during a quiz or its results (§21.2). It goes by the last config the device saw, offline too. Update Octoday opens the server’s `updateUrl`, or the Play Store. Sync keeps running underneath, so the copy can promise that progress is saved (q19; FE-21 confirms).',
  notDrawn: 'A soft “update available” prompt: not in the MVP (only the forced one, §21.2). The store page: the system’s. iPhone: with the iOS phase.',
};
const R = [
  { id: '20.1', title: 'The takeover', variants: 'L D HC AX', screen: (ctx) => take(ctx),
    desc: 'One message and one action. It says what is happening, what to do, and what is not lost (q19), with no blame and no version numbers. It cannot be dismissed: the old version can no longer work with the server. A player who cannot get the update (an old phone, a staged rollout that has not reached them, ADR 0104) has Contact support: the mail app opens to the support address with the version and update ID filled in (SAFE-04).',
    notes: { 'Reading order': ['“Time to update Octoday”, heading (focus moves here)', 'The line, ending “Your progress is saved.”', '“Contact support”, button', '“Update Octoday”, button'], ...N, 'Taps': '1, then the store’s Update; 1 to email support.', 'Copy forms': 'No variable.' } },
  { id: '20.2', title: 'Offline: it still shows, from the last config', variants: 'L D', screen: (ctx) => take(ctx, { banner: offlineBanner(ctx, 'You’re offline. Connect to update.') }),
    desc: 'The last config the device saw said this version is too old, so the screen shows offline too (§21.2). The banner says what is needed. Update Octoday stays enabled: the store shows its own offline message, and the button works the moment the connection returns. Results played before the takeover wait in the outbox.',
    notes: { 'Reading order': ['“You’re offline. Connect to update.” (status)', 'As 20.1'], ...N, 'Taps': 'As 20.1, once online.', 'Copy forms': 'No variable.' } },
  { id: '20.3', title: 'It waits for a quiz and its results, then takes over (a light: a quiz; b dark: its results; c high contrast: a quiz)', frames: [{ id: '20.3a', v: 'L', label: 'Light: a quiz in progress', screen: (ctx) => sess(ctx, 1) }, { id: '20.3b', v: 'D', label: 'Dark: its results', screen: pending }],
    desc: 'A config that arrives during a quiz changes nothing in the quiz: the player finishes it (20.3a) and sees its results (20.3b), and the result is saved and queued as always. While an update is pending, the results offer nothing that cannot work: Up next, Next quiz and Challenge a friend are not drawn, and the pinned primary is “Update to keep playing” over the line “An update is ready. Your result is saved.” (20.3b); it opens the takeover (20.1). Back and the tab bar also go to the takeover, so quizzes cannot be chained on the old version. Review answers and Share result stay, since they do not leave the results; closing them returns to the results. A cold start below the version shows the takeover at once. FE-21 builds this rule.',
    notes: { 'Reading order': ['The quiz as DS-04 draws it', 'The results as DS-04 17.1, without Challenge a friend', '“An update is ready. Your result is saved.”', '“Update to keep playing”, button (pinned)'], ...N, 'Focus and announcements': 'Nothing is announced during the quiz. On the results, focus starts on the score as DS-04 17; the update line is read in order, not announced. Update to keep playing opens 20.1, and focus moves to its heading.', 'Haptics and sound': 'tap on Update to keep playing, the primary; the results’ own buttons as DS-04 17. No sound.', 'Taps': '1 to the takeover, then 1 to update.', 'Copy forms': 'No variable.', 'Tokens and components': 'DS-04’s session (board 8) and results (board 17); Button 13.1 L as the primary in place of Next quiz.' } },
  { id: '20.4', title: 'Android Back leaves the app', variants: 'L D', screen: (ctx) => take(ctx, { layer: back(ctx) }),
    desc: 'The takeover is a root screen with nothing to go back to, so Android Back (button or gesture) does what it does on any root screen: the app goes to the background at once, with no swallowed press. Returning to the app, or a cold start, shows the takeover again until the update is installed. The dashed tag is board furniture.',
    notes: { 'Reading order': ['As 20.1'], ...N, 'Taps': '1 (Back) to leave.', 'Copy forms': 'No variable.' } },
];
bd({ ...B, rows: R });

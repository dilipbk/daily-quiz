import { parts, menu, alertDialog, compete, segmented, listTitle, card, toast, button, offlineBanner } from './g-compete.mjs';
import { comparison } from './g-result.mjs';

const N = {
  'Role, label, state': 'Menu items read as menu items. The confirmation is the platform’s alert (16.8): “Block Amira K.?”, its message read in full; “Block” is destructive in words and colour (A11Y-05).',
  'Focus and announcements': 'Focus starts on Cancel, the safe choice. After Block the screen goes back to Compete, focus moves to its heading and the toast is announced. After Cancel focus returns to More options.',
  'Haptics and sound': 'selection on More options and on the toast’s Undo. The alert’s buttons: the platform’s own. No sound.',
  'Motion': 'Platform menu and alert. The blocked player’s cards fade and the list closes up (base, gentle). The toast rises 16 and fades in (base, gentle), as board 4.',
  'Reduce Motion': 'The platform’s own; the list closes up with a 150 ms fade; the toast fades over 150 ms with no rise.',
  'Reach and targets': 'Menu rows 48 dp; alert text buttons 48 dp, stacked end-aligned at the largest text (16.8). Toast Undo 48 dp.',
  'Tokens and components': 'Menu 16.4, alert 16.8 (surface.raised, error on Block), Toast 13.4 with Undo, OfflineBanner 13.5, ChallengeCard 10.6.',
};
const ALERT = { title: 'Block Amira K.?', body: 'Amira won’t be able to challenge you, and you won’t see each other’s challenges. Open challenges between you end now. Amira isn’t told.', buttons: [['Cancel'], ['Block', true]] };
// Kenji's challenge is now the first the player can play, so it owns the pinned primary (as 1.6); the toast sits above that bar.
const after = (ctx, o) => compete(ctx, [segmented(ctx), listTitle(ctx, 'In progress'), card(ctx, 'progress', { who: 'kenji', pinned: true }), listTitle(ctx, 'Waiting'), card(ctx, 'waitingNamed', { who: 'sam' })], { an: 1, banner: o.banner, pinned: button(ctx, 'Continue Kenji’s challenge', { icon: 'play' }),
  layer: `<div data-layer style="position: absolute; left: 16px; right: 16px; bottom: 192px; z-index: 10">${toast(ctx, o.toast, { action: 'Undo' })}</div>` });

const B = { n: 7, file: 'ds07-07-block.dc.html', title: 'Block', short: 'Block', reqs: 'SOC-03, SAFE-02, ADR 0117 (q4), q13, A11Y-01, A11Y-05, A11Y-07',
  intro: 'Block is in More options on the challenge landing (5.9) and on the comparison, the two screens that show another player (ADR 0117, q4). The alert says what changes and that the other player is not told. A blocked player can’t challenge you: their links and codes reach “This challenge isn’t available” (5.6), the same words as a code that doesn’t exist (q13). Open challenges between the two end at once and show as expired, in words that name no duration, so neither can tell a block from a challenge that ran out (SAFE-02). Its lasting place is Settings, Blocked users (board 18, part B), where Unblock is.',
  notDrawn: 'Loading and error: block is applied on the phone at once and sent to the server with the outbox, so it cannot fail in front of the player; BE-15 retries. Empty: n/a.',
};
const R = [
    { id: '7.1', title: 'The menu on the comparison', variants: 'L D', screen: (ctx) => comparison({ ...ctx, mark: false }, { layer: menu(ctx, [['Report quiz', 'flag'], ['Report Amira K.', 'flag'], ['Block Amira K.', 'block']], 1) }),
      desc: 'The same three items as the landing’s menu (5.9).',
      notes: { 'Reading order': ['“Report quiz”, menu item', '“Report Amira K.”, menu item', '“Block Amira K.”, menu item'], ...N, 'Taps': '2 to the alert.', 'Copy forms': 'The username is the server’s, already filtered (SAFE-03).' } },
    { id: '7.2', title: 'The confirmation', variants: 'L D HC AX', screen: (ctx) => ({ ...comparison({ ...ctx, mark: false }), layer: alertDialog(ctx, ctx.ax ? { ...ALERT, buttons: [...ALERT.buttons].reverse() } : ALERT), oneScreen: true }),
      desc: 'Alerts are for destructive confirmations only (§8.2). The message names each effect in plain words, and “Amira isn’t told”. At the largest text the buttons stack end-aligned with Block first (16.8), and the frame is cut at one screen.',
      notes: { 'Reading order': ['“Block Amira K.?”, alert title', 'The message, in full', '“Cancel”, button', '“Block”, button, destructive (at the largest size the stack puts it first, and it is read first)'], ...N, 'Taps': '1 to block, 1 to cancel; the scrim and back cancel.', 'Copy forms': 'No count. The first name is the username’s first word; a one-word username is used whole.' } },
    { id: '7.3', title: 'Blocked: back to Compete, with Undo', variants: 'L D', screen: (ctx) => after(ctx, { toast: 'Amira K. blocked' }),
      desc: 'Amira’s cards are gone from the Inbox. The toast’s Undo is the quick way back; its lasting place is Settings, Blocked users (part B).',
      notes: { 'Reading order': ['“Compete”, heading', '“Amira K. blocked. Undo, button” (status, polite)', 'The remaining cards', '“Continue Kenji’s challenge”, button (pinned)'], ...N, 'Taps': '1 to undo.', 'Copy forms': 'No variable.' } },
    { id: '7.4', title: 'Offline', variants: 'L D', screen: (ctx) => after(ctx, { toast: 'Amira K. blocked on this phone. It applies everywhere when you’re back online.', banner: offlineBanner(ctx, 'You’re offline. Showing challenges from your last visit.') }),
      desc: 'The block applies on the phone at once and goes to the server from the outbox, so blocking is never refused for want of a connection.',
      notes: { 'Reading order': ['“Compete”, heading', 'The offline banner', 'The toast, with Undo', 'The remaining cards', '“Continue Kenji’s challenge”, button (pinned)'], ...N, 'Taps': '1 to undo.', 'Copy forms': 'No variable.' } },
  ];
parts(B, [R.slice(0, 2), R.slice(2)]);

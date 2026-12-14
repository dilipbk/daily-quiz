import { bd, set, row, group, SN, SET_NOT, dialog, dialogP, dialogRow, timeInput, button, ann, nat } from './g-settings.mjs';

const N = { ...SN };
const QUIET = 'No notifications during quiet hours. Times follow this phone’s clock, so travel and daylight saving move them with you.';
function screen(ctx, o = {}) {
  const off = !!o.off, a = (n) => (o.an ? n : 0);
  const notice = off ? `<div role="group" aria-label="Notifications are off" style="display: flex; flex-direction: column; gap: 12px; margin: 8px 0; padding: 16px; border-radius: 16px; background: ${ctx.c('surface.sunken')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : ''}">${ann(ctx, a(2), `<p style="margin: 0; ${nat(ctx, 16, 24)} color: ${ctx.c('text.primary')}">Notifications are off for Octoday on this phone. Turn them on in system settings to get streak reminders and challenge news.</p>`)}${ann(ctx, a(3), button(ctx, 'Open system settings', { variant: 'secondary', size: 'M' }))}</div>` : '';
  const sw = (label, sub, on, n) => row(ctx, { label, sub, trail: 'switch', on: off ? false : on, disabled: off, an: a(n) });
  return set(ctx, 'Notifications', [notice, group(ctx, 'Notify me about', [sw('Streak reminders', 'Once a day, only if you haven’t played', true, off ? 4 : 2), sw('Challenges', 'Your turn, and results when a challenge ends', true, off ? 0 : 3), sw('Product news', 'New features, now and then', false, off ? 0 : 4)]),
    group(ctx, 'When', [row(ctx, { label: 'Reminder time', sub: '7:30 PM', disabled: off, an: a(off ? 0 : 5) }), row(ctx, { label: 'Quiet hours', sub: '10:00 PM to 8:00 AM', disabled: off, an: a(off ? 0 : 6) })], QUIET, { anFoot: a(off ? 0 : 7) })], { an: a(1), scrolls: ctx.ax ? false : off, layer: o.layer });
}

const B = { n: 14, file: 'ds07-14-notifications.dc.html', title: 'Settings: Notifications', short: 'Notifications', reqs: '§7.11 Notifications, NTF-02, NTF-03, NTF-04, NTF-01, DS-02 D4, q6, A11Y-01, A11Y-07',
  intro: 'What Octoday may send, and when (§7.11 Notifications). Three channels in the MVP: Streak reminders, Challenges and Product news (q6); Product news is off by default (NTF-02). The streak reminder is local, at most once a day, and cancelled once the player plays (NTF-03); its time is the time of the first quiz unless changed (NTF-01). Quiet hours default to 10:00 PM to 8:00 AM, local time (NTF-04).',
  notDrawn: `Friends and Events switches: their features are V1 (q6); the Android channels exist, unused. iOS categories: with iOS (ADR 0104). The notification primer: DS-05. ${SET_NOT}`,
};
const R = [
  { id: '14.1', machine: { set: ['Notifications', 'Notifications: Per-channel switches', 'Notifications: Reminder time', 'Notifications: Quiet hours'] }, title: 'Permission on', variants: 'L D HC AX', screen: (ctx) => screen(ctx, { an: true }),
    desc: 'Each switch maps to one Android channel, so the system settings and these switches agree. Each line says what the channel sends and how often, so the choice is informed. The footer explains local time once: a reminder at 7:30 PM stays at 7:30 PM after a flight or a daylight-saving change.',
    notes: { 'Reading order': ['“Notifications”, heading', '“Notify me about”, heading; “Streak reminders, Once a day, only if you haven’t played, switch, on”', '“Challenges …, switch, on”', '“Product news, New features, now and then, switch, off”', '“When”, heading; “Reminder time, 7:30 PM”, button', '“Quiet hours, 10:00 PM to 8:00 AM”, button', 'Footer: quiet hours and local time'], ...N,
      'Taps': '1 to switch a channel; 2 to change a time (row, then OK).', 'Copy forms': 'Times in the device’s 12- or 24-hour format (“7:30 PM” / “19:30”), local wall-clock time.' } },
  { id: '14.2', machine: { set: ['Notifications: Per-channel switches'] }, title: 'Permission off', variants: 'L D AX', screen: (ctx) => screen(ctx, { off: true, an: true }),
    desc: 'DS-02 D4: when the system permission is off, every switch shows off and is disabled, one line says why, and “Open system settings” is the one way forward (the app cannot ask again from here; NTF-01 re-offers at its moments). The values the player chose are kept and return when the permission does.',
    notes: { 'Reading order': ['“Notifications”, heading', '“Notifications are off for Octoday on this phone. …”', '“Open system settings”, button', '“Streak reminders …, switch, off, dimmed” and the rest, dimmed'], ...N, 'Taps': '1 to system settings.', 'Copy forms': 'No variable.' } },
  { id: '14.3', machine: { set: ['Notifications: Reminder time'] }, title: 'The reminder time picker', variants: 'L D', screen: (ctx) => screen(ctx, { layer: dialog(ctx, 'Reminder time', dialogP(ctx, 'We remind you only on days you haven’t played yet.') + timeInput(ctx, '7', '30', true)) }),
    desc: 'The platform time picker (stand-in; the system draws it). A time inside quiet hours is allowed: the reminder then moves to the end of quiet hours, and the row says “8:00 AM, after quiet hours” (NTF-01).',
    notes: { 'Reading order': ['“Reminder time”, dialog title', 'The line', 'The platform picker: hour, minute, AM or PM', '“Cancel”, “OK”'], ...N, 'Taps': '2: set the time, then OK.', 'Copy forms': 'The device clock format.' } },
  { id: '14.4', machine: { set: ['Notifications: Quiet hours'] }, title: 'The quiet-hours picker', variants: 'L D', screen: (ctx) => screen(ctx, { layer: dialog(ctx, 'Quiet hours', dialogP(ctx, 'No notifications between these times.') + dialogRow(ctx, 'From', '10:00 PM') + dialogRow(ctx, 'To', '8:00 AM')) }),
    desc: 'Two times, each opening the platform picker of 14.3. A span past midnight is the normal case and needs no explaining. Equal times mean no quiet hours, and the row then says “Off”.',
    notes: { 'Reading order': ['“Quiet hours”, dialog title', 'The line', '“From, 10:00 PM”, button', '“To, 8:00 AM”, button', '“Cancel”, “OK”'], ...N, 'Taps': '3 to change one end (row, time, OK).', 'Copy forms': 'The device clock format.' } },
];
bd({ ...B, rows: R });

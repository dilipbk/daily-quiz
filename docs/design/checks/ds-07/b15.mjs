import { bd, set, row, group, SN, SET_NOT } from './g-settings.mjs';

const N = { ...SN };
const A11Y = 'Accessibility: Dyslexia-friendly font, Accessibility: High contrast, Accessibility: Reduce Motion override, Accessibility: Larger answer buttons'.split(', ');
const access = (ctx, an) => set(ctx, 'Accessibility', [group(ctx, '', [
  row(ctx, { label: 'High-contrast theme', sub: 'Stronger colours and borders everywhere', trail: 'switch', on: ctx.hc, an: an ? 2 : 0 }),
  row(ctx, { label: 'Larger answer buttons', sub: 'Taller buttons with bigger text in quizzes', trail: 'switch', on: false, an: an ? 3 : 0 }),
  row(ctx, { label: 'Dyslexia-friendly font', sub: 'Lexend for questions and answers', trail: 'switch', on: false, an: an ? 4 : 0 }),
  row(ctx, { label: 'Reduce motion', sub: 'Fewer animations and no shaking', trail: 'switch', on: false, an: an ? 5 : 0 })], 'With Reduce motion off, Octoday follows your device’s setting. Text size follows your device too.', { anFoot: an ? 6 : 0 })], { an: an ? 1 : 0 });
const sound = (ctx, an) => set(ctx, 'Sound and haptics', [group(ctx, '', [
  row(ctx, { label: 'Sound effects', sub: 'Answers, rewards and the timer', trail: 'switch', on: true, an: an ? 2 : 0 }),
  row(ctx, { label: 'Music', trail: 'switch', on: false, an: an ? 3 : 0 }),
  row(ctx, { label: 'Volume', sub: '70%', trail: 'slider', pct: 70, aria: 'Volume, 70%', an: an ? 4 : 0 }),
  row(ctx, { label: 'Haptics', sub: 'Vibration on answers and rewards', trail: 'switch', on: true, an: an ? 5 : 0 })], 'Sound follows your phone’s silent mode. Haptics follow your phone’s vibration setting.', { anFoot: an ? 6 : 0 })], { an: an ? 1 : 0 });

const B = { n: 15, file: 'ds07-15-accessibility-sound.dc.html', title: 'Settings: Accessibility, and Sound and haptics', short: 'Accessibility and Sound', reqs: '§7.11 Accessibility, §7.11 Sound and haptics, A11Y-12, A11Y-03, A11Y-04, §12.6, A11Y-01, A11Y-07',
  intro: 'Two §7.11 groups drawn on DS-03 16.5’s rows. Accessibility: the high-contrast theme, larger answer buttons and the dyslexia-friendly font (A11Y-12), and the Reduce motion override. Text size is the device’s (A11Y-03), so it has no switch here; the footer says so. Sound and haptics: sound effects, music, volume and haptics.',
  notDrawn: `Each setting’s effect: DS-03 (high contrast, board 3), DS-04 (larger answer buttons and Lexend, the session boards). ${SET_NOT}`,
};
const R = [
  { id: '15.1', machine: { set: ['Accessibility', ...A11Y] }, title: 'Accessibility', variants: 'L D HC AX', screen: (ctx) => access(ctx, true),
    desc: 'All four off by default. The high-contrast frame is the same screen with High-contrast theme on: the theme changes at once, everywhere, with no restart. Each line says what the switch changes, in a player’s words.',
    notes: { 'Reading order': ['“Accessibility”, heading', '“High-contrast theme, Stronger colours and borders everywhere, switch, off”', '“Larger answer buttons …, switch, off”', '“Dyslexia-friendly font, Lexend for questions and answers, switch, off”', '“Reduce motion …, switch, off”', 'Footer: “With Reduce motion off, Octoday follows your device’s setting. Text size follows your device too.”'], ...N,
      'Focus and announcements': 'Turning on the high-contrast theme keeps focus on its switch and announces “on”; the redraw announces nothing else.', 'Taps': '1 per setting.', 'Copy forms': 'No variable.' } },
  { id: '15.2', machine: { set: ['Sound and haptics', 'Sound and haptics: Sound effects', 'Sound and haptics: Music', 'Sound and haptics: Volume', 'Sound and haptics: Haptics'] }, title: 'Sound and haptics', variants: 'L D AX', screen: (ctx) => sound(ctx, true),
    desc: 'Sound effects and haptics on, music off by default; volume at 70%. The slider’s value is in words beside it. At the largest text the slider moves under its label at full width (16.5).',
    notes: { 'Reading order': ['“Sound and haptics”, heading', '“Sound effects, Answers, rewards and the timer, switch, on”', '“Music, switch, off”', '“Volume, 70%, adjustable” (swipe up or down to change in steps of 10%)', '“Haptics …, switch, on”', 'Footer'], ...N, 'Taps': '1 per switch; drag or tap the slider.', 'Copy forms': 'Volume as Intl percent.' } },
];
bd({ ...B, rows: R });

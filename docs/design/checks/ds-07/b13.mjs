import { bd, set, row, group, SN, SET_NOT } from './g-settings.mjs';
import { choiceDialog as choice } from '../ds-04/g-today.mjs';

// DS-03 16.6 at the largest text: the dialog is capped at the screen less the platform's 24 dp margins; the title and Cancel stay,
// the supporting line and the options scroll between them. Wraps DS-04's dialog (not edited); its markup is matched exactly.
// shortcut: string-patches DS-04's choiceDialog markup to cap it at the largest text; move the cap into g-today.mjs's choiceDialog when DS-04's files may change.
const patch = (h, from, to) => { if (!h.includes(from)) throw new Error(`choiceDialog markup changed: ${from}`); return h.replace(from, to); };
const choiceDialog = (ctx, o) => { const h = choice(ctx, o); if (!ctx.ax) return h;
  const r = patch(patch(patch(h, '"><h2', '; max-height: 100%; min-height: 0"><h2'), '</h2><p', '</h2><div style="flex: 1 1 auto; min-height: 0; overflow: hidden; display: flex; flex-direction: column; gap: 8px"><p'),
    '</div><div style="display: flex; justify-content: flex-end">', '</div></div><div style="flex: none; display: flex; justify-content: flex-end">');
  if (r.split('min-height: 0').length !== 3) throw new Error('choiceDialog markup changed'); return r; };

const D13 = 'Speed still earns points, whichever timer you choose: the bonus counts against the standard time.';
const N = { ...SN };
const play = (ctx, o = {}) => set(ctx, 'Play', [group(ctx, 'Quizzes', [row(ctx, { label: 'Default mode', sub: 'Standard', an: o.an ? 2 : 0 }),
  row(ctx, { label: 'Timer', sub: o.ax ? 'Untimed, at large text sizes' : 'Standard', an: o.an ? 3 : 0 })], o.ax ? `At large text sizes questions have no clock until you choose a timer. ${D13}` : D13, { anFoot: o.an ? 4 : 0 }),
  group(ctx, '', [row(ctx, { label: 'Auto-advance', sub: 'Go to the next question after the explanation', trail: 'switch', on: false, an: o.an ? 5 : 0 }), row(ctx, { label: 'Daily goal', sub: 'Regular · 50 XP a day', an: o.an ? 6 : 0 })])], { an: o.an ? 1 : 0, layer: o.layer, scrolls: ctx.ax && !!o.layer, oneScreen: ctx.ax && !!o.layer });
const TIMER = (pick) => ({ title: 'Timer', body: 'Speed still earns points, whichever you choose.', options: [['Standard', 'The usual time for each question', pick === 0], ['Extended ×1.5', 'Half as much time again', pick === 1], ['Extended ×2', 'Twice the usual time', pick === 2], ['Untimed', 'No clock. Questions never time out.', pick === 3]] });
// Under ADR 0115's default the dialog shows Untimed checked and says it is the default, not the player's choice.
const TIMER_AX = { ...TIMER(3), body: 'At large text sizes questions have no clock until you choose. Speed still earns points, whichever you choose.' };
const MODE = { title: 'Default mode', body: 'You can change the mode for any quiz before it starts.', options: [['Standard', 'The timer you set, and the speed bonus', true], ['Relaxed', 'No clock and no speed bonus. Full XP.', false]] };

const B = { n: 13, file: 'ds07-13-play.dc.html', title: 'Settings: Play', short: 'Play', reqs: '§7.11 Play, A11Y-08, D13, PLAY-02, ADR 0115, XP-03, §8.3 settings/timer, A11Y-01, A11Y-03, A11Y-07',
  intro: 'How quizzes play (§7.11 Play): the default mode (PLAY-02), the timer (A11Y-08) with the D13 line in its footer and in its dialog, auto-advance (off by default), and the daily goal, which opens DS-04 board 6’s dialog. On Android the timer is a single-choice dialog (DS-03 16.6), so `settings/timer` is iPhone’s menu or goes (plan §10.5; FE-20 decides).',
  notDrawn: `The daily-goal dialog: DS-04 board 6, cited. ${SET_NOT}`,
};
const R = [
  { id: '13.1', machine: { set: ['Play', 'Play: Default mode', 'Play: Timer', 'Play: Auto-advance'] }, title: 'Default', variants: 'L D HC AX', screen: (ctx) => play(ctx, { an: true }),
    desc: 'Standard mode, Standard timer, auto-advance off. On 13.1d, at the largest text, Standard is a timer the player chose; with no choice made the row reads as 13.3 (ADR 0115). The footer under Timer is the D13 line §7.11 asks for, in words a player reads once: speed still earns points, whichever timer they choose.',
    notes: { 'Reading order': ['“Play”, heading', '“Quizzes”, heading; “Default mode, Standard”, button', '“Timer, Standard”, button', 'Footer: the D13 line', '“Auto-advance, Go to the next question after the explanation, switch, off”', '“Daily goal, Regular, 50 XP a day”, button'], ...N,
      'Taps': '2 to change the timer (row, option); the dialog closes on the choice.', 'Copy forms': '“{goal} · {xp} XP a day”: Intl number.' } },
  { id: '13.2', machine: { set: ['Play: Timer'] }, title: 'The timer dialog', variants: 'L D AX', screen: (ctx) => play(ctx, { layer: choiceDialog(ctx, TIMER(0)) }),
    desc: 'DS-03 16.6’s single-choice dialog. 13.2d is the dialog after the player chose Standard; under the ADR 0115 default it reads as 13.5. The supporting line repeats D13. Choosing applies and closes; Cancel, Back or the scrim keep the old value. At the largest text the options scroll inside the dialog while the title and Cancel stay (16.6).',
    notes: { 'Reading order': ['“Timer”, dialog title', '“Speed still earns points, whichever you choose.”', '“Standard, The usual time for each question, radio button, checked, 1 of 4” (focus starts here)', 'Extended ×1.5, Extended ×2, Untimed', '“Cancel”, button'], ...N, 'Taps': '1 to choose.', 'Copy forms': 'No variable.' } },
  { id: '13.3', machine: { set: ['Play: Timer'] }, title: 'At accessibility text sizes: Untimed by default (a light and b dark at the default size, c largest text, d high contrast)', variants: 'AX', frames: [['a', 'L', 'Light: the copy'], ['b', 'D', 'Dark: the copy'], ['c', 'AX', 'Largest text']].map(([s, v, label]) => ({ id: `13.3${s}`, v, label, screen: (ctx) => play(ctx, { ax: true }) })),
    desc: 'ADR 0115: at accessibility text sizes (AX1 to AX5, Android font scale 1.5 or more) the timer is Untimed until the player chooses one. The row says why, “Untimed, at large text sizes”, and the footer says how to change it. Choosing any option here, Untimed included, makes it the player’s own choice. The light and dark frames show the same copy at the default size, to check it in both themes.',
    notes: { 'Reading order': ['“Play”', '“Default mode, Standard”', '“Timer, Untimed, at large text sizes”, button', 'Footer: “At large text sizes questions have no clock until you choose a timer.” and the D13 line', 'Auto-advance; Daily goal'], ...N, 'Taps': 'As 13.1.', 'Copy forms': 'No variable.' } },
  { id: '13.4', machine: { set: ['Play: Default mode'] }, title: 'The default-mode dialog', variants: 'L D', screen: (ctx) => play(ctx, { layer: choiceDialog(ctx, MODE) }),
    desc: 'Standard or Relaxed (PLAY-02). Relaxed’s line says plainly what it costs and what it keeps: no speed bonus, full XP. Standard’s line holds under every timer, Untimed included (D13, ADR 0115).',
    notes: { 'Reading order': ['“Default mode”, dialog title', 'The line', '“Standard, The timer you set, and the speed bonus, radio button, checked, 1 of 2”', '“Relaxed, No clock and no speed bonus. Full XP.”', '“Cancel”'], ...N, 'Taps': '1 to choose.', 'Copy forms': 'No variable.' } },
  { id: '13.5', machine: { set: ['Play: Timer'] }, title: 'The timer dialog under the default at accessibility text sizes (a light and b dark at the default size, c largest text, d high contrast)', variants: 'AX', frames: [['a', 'L', 'Light: the copy'], ['b', 'D', 'Dark: the copy'], ['c', 'AX', 'Largest text']].map(([x, v, label]) => ({ id: `13.5${x}`, v, label, screen: (ctx) => play(ctx, { ax: true, layer: choiceDialog(ctx, TIMER_AX) }) })),
    desc: 'ADR 0115: Untimed is checked because it is the default at these sizes, and the supporting line says so before the D13 line, so the player sees it was not their choice. Choosing any option, Untimed included, makes it theirs and the row drops “at large text sizes”. At the largest text (13.5c) the dialog fits the screen: the title and Cancel stay, and the supporting line and the options scroll between them (16.6, as 13.2d); drawn at the top of the scroll, the last options below.',
    notes: { 'Reading order': ['“Timer”, dialog title', '“At large text sizes questions have no clock until you choose. Speed still earns points, whichever you choose.”', '“Untimed, No clock. Questions never time out., radio button, checked, 4 of 4” (focus starts here)', 'Standard, Extended ×1.5, Extended ×2', '“Cancel”, button'], ...N, 'Taps': '1 to choose.', 'Copy forms': 'No variable.' } },
];
bd({ ...B, rows: R });

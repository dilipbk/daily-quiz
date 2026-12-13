// Group "choice" (boards 8 and 9): the session screen for the two text-choice types, composed from lib's session parts.
import { sessionHeader, questionCard, answers, explanation, button, ann, line, ty } from './lib.mjs';

// One session screen. o: q, i (0-based), marks, timer, points, zone (the answers, or the explaining card when `pinned` is set), pinned, media, mark (annotate), bodyStyle
export function screen(ctx, o) {
  const dom = o.q.dom, ground = ctx.c('question.ground', dom), a = (n) => (o.mark === false ? 0 : n);
  return { bg: ground, barBg: ground, pinnedBg: ground, bodyStyle: o.bodyStyle,
    top: sessionHeader(ctx, { dom, marks: o.marks, timer: o.timer, points: o.points, an: [a(1), a(2), a(3), a(4)] }),
    body: questionCard(ctx, { dom, at: o.i + 1, n: 8, text: o.q.text, media: o.media, an: a(5) }) + (o.pinned && o.zone ? `<div style="display: flex; flex-direction: column; gap: 12px; ${ctx.ax ? '' : 'margin-top: auto;'}">${o.zone}</div>` : ''),
    answers: o.pinned ? undefined : o.zone, // `explaining` has a pinned button: its card takes the answers' place and scrolls
    pinned: o.pinned };
}
// Tile states for a phase. pick: the chosen option, or null on a timeout.
export const tiles = (q, pick, phase) => q.options.map((l) => phase === 'presenting' ? [l, 'idle'] : phase === 'pressed' ? [l, l === pick ? 'pressed' : 'idle']
  : phase === 'locked' ? [l, l === pick ? 'locked' : 'disabled']
  : l === q.answer ? [l, pick === l ? 'correct' : 'revealed', pick === l ? 'Correct' : 'Correct answer'] : l === pick ? [l, 'incorrect', 'Incorrect'] : [l, 'disabled']);
export const choices = (ctx, q, pick, phase, o = {}) => answers(ctx, tiles(q, pick, phase), { an: o.mark === false ? 0 : 6, minH: o.minH });
export const timesUp = (ctx) => `<div role="status" style="margin-top: ${ctx.ax ? 0 : 'auto'}; color: ${ctx.c('text.primary')}">${line(ctx, 'headline', 'Time’s up', { icon: 'clock', w: 700 })}</div>`;
// The explaining zone: verdict, the answer, the explanation. Expanded adds "Show less" where "Read more" was (DS-03 14.1).
export function explain(ctx, q, verdict, o = {}) {
  const head = { correct: 'Correct', incorrect: 'Incorrect', timeout: 'Time’s up' }[verdict];
  let html = explanation(ctx, { verdict, head, answerLine: verdict === 'correct' ? q.answer : `The answer is ${q.answer}.`, body: o.body ?? q.why, source: q.source, collapsed: o.collapsed, an: o.mark === false ? 0 : 6 });
  if (o.expanded && !ctx.ax) {
    const at = html.lastIndexOf('<a data-src');
    if (at < 0) throw new Error('explanation: source row not found');
    html = html.slice(0, at) + button(ctx, 'Show less', { variant: 'tertiary', start: true }) + html.slice(at);
  }
  return html;
}
export const next = (ctx, label = 'Next question', mark) => ann(ctx, mark === false ? 0 : 7, button(ctx, label));
// A picture block inside the question paper (DS-03 8.3): a 300:130 box in every media state, so the answers never move.
export function picture(ctx, dom, state = 'ready') {
  const on = ctx.cat(dom, 'onFill'), box = `width: 100%; aspect-ratio: 300 / 130; box-sizing: border-box; border-radius: 12px; overflow: hidden;`;
  if (state === 'slow') return `<div role="img" aria-label="A planet with wide rings, drawn as a paper cut-out. Loading." style="${box} display: flex; align-items: center; justify-content: center; background: ${ctx.c('skeleton.bg')}; color: ${ctx.c('text.primary')}; ${ty(ctx, 'footnote', { w: 700 })}">Still loading</div>`;
  if (state === 'failed') return `<div style="${box} aspect-ratio: auto; min-height: ${Math.round(310 * 130 / 300)}px; display: flex; flex-direction: column; justify-content: center; gap: 4px; padding: 12px 16px; border: 2px dashed ${on}; color: ${on}"><p style="margin: 0; ${ty(ctx, 'footnote', { w: 700 })}">We couldn’t load the picture.</p><p style="margin: 0; ${ty(ctx, 'footnote')} overflow-wrap: anywhere">It shows: a planet with wide rings, drawn as a paper cut-out.</p></div>${button(ctx, 'Reload picture', { variant: 'tertiary', start: true, color: on, icon: 'reload' })}`;
  return `<div role="img" aria-label="A planet with wide rings, drawn as a paper cut-out." style="${box} background: ${ctx.c('surface.sunken')}"><svg viewBox="0 0 300 130" width="100%" height="100%" aria-hidden="true" style="display: block"><g transform="rotate(-12 150 66)"><ellipse cx="150" cy="66" rx="112" ry="22" fill="none" stroke="${ctx.cat('history', 'fill')}" stroke-width="12"/><circle cx="150" cy="66" r="42" fill="${ctx.cat('food', 'fill')}"/><ellipse cx="150" cy="66" rx="112" ry="22" fill="none" stroke="${ctx.cat('history', 'fill')}" stroke-width="12" pathLength="100" stroke-dasharray="50 50"/></g></svg></div>`;
}
// A thin thumb at the trailing edge: the question scrolls under the pinned answers.
export const scrollThumb = (ctx) => `<span aria-hidden="true" style="position: absolute; right: 4px; top: 12px; width: 4px; height: 96px; border-radius: 2px; background: ${ctx.c('text.secondary')}"></span>`;
export const SCROLLS = 'position: relative; overflow: hidden" data-scrolls="1';

// Notes every session row shares; a row overrides what differs.
export const NOTES = {
  'Haptics and sound': 'Answer tap: <b>selection</b> within 100 ms (§10.4). Leave quiz: <b>selection</b>. No sound until the reveal.',
  'Motion': 'A new question: the paper fades in and rises 8 dp (opacity and transform, base, gentle), inside the 300 ms of §15.2. The ring and the bar burn down on the UI thread, linear over the limit (ADR 0035). Press: scale 0.98 (instant, snappy) plus a 12% veil of the tile’s ink.',
  'Reduce Motion': 'The paper fades in over 150 ms and does not move. The ring and the bar step once a second; the seconds stay text (A11Y-04). Press: the veil alone.',
  'Reach and targets': 'Each answer 380 × 88 dp, 8 dp apart, the lowest 36 dp above the screen’s bottom edge. Leave quiz 48 × 48. The ring, the segments and the points are not controls.',
};
const ORDER = ['Reading order', 'Role, label, state', 'Focus and announcements', 'Haptics and sound', 'Motion', 'Reduce Motion', 'Taps', 'Reach and targets', 'Copy forms', 'Tokens and components'];
export const notes = (over) => { const all = { ...NOTES, ...over }; return Object.fromEntries(ORDER.filter((k) => all[k]).map((k) => [k, all[k]])); };

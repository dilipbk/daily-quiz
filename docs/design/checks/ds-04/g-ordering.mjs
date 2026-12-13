// Group "ordering": helpers for boards 12 (ordering in the session) and 13 (the OrderingRow sheet).
import { mkCtx, ty, px, esc, icon, ann, button, orderingRow, sessionHeader, questionCard, explanation, QUIZ, marksAt } from './lib.mjs';

export const Q = QUIZ[4], DOM = Q.dom, N = Q.options.length;
export const START = Q.options; // Rio de Janeiro, Paris, London, Tokyo
export const MOVED = ['London', 'Tokyo', 'Rio de Janeiro', 'Paris']; // the incorrect attempt: places 2 and 3 swapped
export const ORDER_LINE = 'The order is London, Rio de Janeiro, Tokyo, Paris.';
export const tint = (ctx) => ctx.cat(DOM, 'tint');
// Largest text in dark and high contrast: lib's AX is light only.
export const axCtx = (v) => ({ ...mkCtx(v), ax: true, mark: false });

// lib's row, with three fixes for large text: “Tap a place” goes under the text, not beside it; words break only when one
// is wider than the row; and the grip is dropped at the largest size, as buttons drop their icons (DS-03 13.2), so the text has the width.
export function orow(ctx, label, pos, state, o = {}) {
  let h = orderingRow(ctx, label, pos, state, state === 'selected' ? { ...o, sub: 'Tap a place' } : o).replace(/overflow-wrap: anywhere/g, 'overflow-wrap: break-word; hyphens: auto');
  if (state === 'selected') h = h.replace(/<span style="[^"]*">Tap a place<\/span>(?=<\/div>$)/, '');
  if (ctx.ax) h = h.replace(/<span style="display: flex; color: [^"]*"><svg(?:(?!<\/svg>).)*<\/svg><\/span>(?=<\/div>$)/, '');
  return h;
}
// items: [label, state, opts]; places count from 1 and skip nothing, a drop target takes the place it marks.
export function olist(ctx, items, o = {}) {
  const of = items.length;
  return ann(ctx, o.an, `<div role="list" aria-label="${esc(o.label ?? 'Your order')}" style="display: flex; flex-direction: column; gap: 8px">${items.map(([l, s, x], i) => orow(ctx, l, i + 1, s, { of, ...x })).join('')}</div>`);
}
// The picked-up row floats over the dashed place it would drop into.
export function dragList(ctx, before, picked, after, o = {}) {
  const of = before.length + after.length + 1, place = before.length + 1;
  const row = (l, i, s = 'idle', x) => orow(ctx, l, i, s, { of, ...x });
  return ann(ctx, o.an, `<div role="list" aria-label="Your order" style="display: flex; flex-direction: column; gap: 8px">${before.map((l, i) => row(l, i + 1)).join('')}<div style="position: relative">${orow(ctx, `Place ${place}`, place, 'target')}<div style="position: absolute; left: 12px; right: -4px; top: -22px; z-index: 2">${row(picked, place, 'picked', { rm: o.rm })}</div></div>${after.map((l, i) => row(l, place + 1 + i)).join('')}</div>`);
}
export const hint = (ctx, text, an) => ann(ctx, an, `<p style="margin: 0; ${ty(ctx, 'callout')} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(text)}</p>`);
// The word that goes with the row marks at the reveal (A11Y-05: icon, word and colour).
export function verdict(ctx, kind, an) {
  const [ic, word, col] = { correct: ['check', 'Correct', ctx.c('success')], incorrect: ['x', 'Incorrect', ctx.c('error')], timeout: ['clock', 'Time’s up', ctx.c('text.primary')] }[kind];
  return ann(ctx, an, `<p role="status" style="margin: 0; display: flex; align-items: center; gap: 8px; color: ${col}; ${ty(ctx, 'headline', { w: 700 })}">${icon(ic, px(ctx, 20, true), 3)}<span>${word}</span></p>`);
}
// One session screen for question 5. o: timer, now (mark of this question), points, zone (html under the question), scroll (the zone is the explaining card), pinned, layer, an
export function screen(ctx, o) {
  const an = o.an ?? {}, zoneBox = `<div style="display: flex; flex-direction: column; gap: 12px; ${ctx.ax ? '' : 'margin-top: auto;'}">${o.zone}</div>`;
  return { bg: tint(ctx), top: sessionHeader(ctx, { dom: DOM, marks: marksAt(4, o.now ?? 'now'), timer: o.timer === undefined ? { secs: 22, frac: 22 / 30 } : o.timer, points: o.points ?? 430, an: an.head }),
    body: questionCard(ctx, { dom: DOM, at: 5, n: 8, text: Q.text, an: an.q }) + (o.scroll ? zoneBox : ''), answers: o.scroll ? undefined : zoneBox,
    pinned: o.pinned === null ? `<div aria-hidden="true" style="height: 56px"></div>` : ann(ctx, an.pin, o.pinned ?? button(ctx, 'Check answer')), layer: o.layer };
}
export const explain = (ctx, verdictKind, an) => explanation(ctx, { verdict: verdictKind, head: { correct: 'Correct', incorrect: 'Incorrect', timeout: 'Time’s up' }[verdictKind], answerLine: verdictKind === 'correct' ? 'London, Rio de Janeiro, Tokyo, Paris' : ORDER_LINE, body: Q.why, source: Q.source, an });
// Stand-in for TalkBack's own Actions menu (system UI, never ours): what the two custom actions look like to a screen-reader user.
export function actionsMenu(ctx, title, actions) {
  const f = `font-family: 'Roboto', system-ui, sans-serif;`;
  return `<div data-layer style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(0,0,0,0.5); z-index: 10"><div role="dialog" aria-label="Actions" style="width: 100%; max-width: 320px; box-sizing: border-box; padding: 20px 0 8px; border-radius: 28px; background: ${ctx.c('surface.raised')}; color: ${ctx.c('text.primary')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''}"><p style="margin: 0; padding: 0 24px 8px; ${f} font-size: 14px; line-height: 20px; color: ${ctx.c('text.secondary')}">${esc(title)}</p>${actions.map((a) => `<button style="display: flex; align-items: center; width: 100%; min-height: 56px; padding: 0 24px; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; ${f} font-size: 16px; line-height: 24px">${esc(a)}</button>`).join('')}</div></div>`;
}
// Board 13: a component panel in place of a phone. cells: [caption, html]
export function panel(ctx, cells, o = {}) {
  const cap = (t) => `<span data-furniture aria-hidden="true" style="font-family: 'Inter', sans-serif; font-size: 11px; line-height: 14px; font-weight: 700; color: ${ctx.c('text.secondary')}">${esc(t)}</span>`;
  return `<div data-phone style="position: relative; width: 412px; box-sizing: border-box; background: ${tint(ctx)}; color: ${ctx.c('text.primary')}; border-radius: 24px; outline: 1px solid #A9A6B5; overflow: hidden"><main data-scroll data-scrolls="1" style="display: flex; flex-direction: column; gap: ${o.gap ?? 16}px; padding: 24px 16px">${cells.map(([c, h]) => `<div style="display: flex; flex-direction: column; gap: 8px">${c ? cap(c) : ''}${h}</div>`).join('')}</main></div>`;
}
export const themed = (id, fn, ax) => ['L', 'D', 'HC'].map((v, i) => ({ id: `${id}${'abc'[i]}`, label: `${{ L: 'Light', D: 'Dark', HC: 'High contrast' }[v]}${ax ? ', largest text' : ''}`, v: ax ? 'AX' : v, screen: () => fn(ax ? axCtx(v) : mkCtx(v)) }));

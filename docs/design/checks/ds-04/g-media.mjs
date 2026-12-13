// Helpers for boards 10 (image_choice) and 11 (type_answer) only.
import { QUIZ, marksAt, sessionHeader, questionCard, ann, icon, ty, px, esc, button } from './lib.mjs';

// One session screen for question i (0-based): header, question card, then o.zone; o.timer null = Untimed.
export function sess(ctx, i, o = {}) {
  const q = QUIZ[i];
  const bg = ctx.c('question.ground', q.dom);
  return { bg, pinnedBg: bg, barBg: o.bottom ? ctx.c('surface.sunken') : bg,
    top: sessionHeader(ctx, { dom: q.dom, marks: marksAt(i, o.mark ?? 'now'), timer: o.timer === null ? null : { secs: 18, frac: 0.6, state: 'running', ...o.timer }, points: o.points ?? 265, an: o.han }),
    body: questionCard(ctx, { dom: q.dom, at: i + 1, n: QUIZ.length, text: q.text, an: o.qan }) + (o.pinned ? o.zone ?? '' : ''), answers: o.pinned ? undefined : o.zone, pinned: o.pinned, bottom: o.bottom };
}
export const statusLine = (ctx, text, ic) => `<p role="status" style="margin: 0; display: flex; align-items: center; gap: 8px; color: ${ctx.c('text.primary')}; ${ty(ctx, 'headline', { w: 700 })}">${icon(ic, px(ctx, 20, true), 2.6)}<span style="min-width: 0; overflow-wrap: anywhere">${esc(text)}</span></p>`;

// Stand-in pictures: four flags, 4:3, drawn flat. Literal flag colours live inside the picture only.
const flag = (inner) => `<svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style="display: block">${inner}</svg>`;
export const FLAGS = [
  { label: 'Flag 1', name: 'Japan', alt: 'A red disc in the centre of a white field.', pic: flag('<rect width="120" height="90" fill="#FFFFFF"/><circle cx="60" cy="45" r="27" fill="#BC002D"/>') },
  { label: 'Flag 2', name: 'Bangladesh', alt: 'A red disc, a little left of centre, on a dark green field.', pic: flag('<rect width="120" height="90" fill="#006A4E"/><circle cx="54" cy="45" r="27" fill="#F42A41"/>') },
  { label: 'Flag 3', name: 'Palau', alt: 'A yellow disc, a little left of centre, on a light blue field.', pic: flag('<rect width="120" height="90" fill="#4AADD6"/><circle cx="52" cy="45" r="26" fill="#FFDE00"/>') },
  { label: 'Flag 4', name: 'Greenland', alt: 'A white band over a red band. A disc left of centre is red on top and white below.', pic: flag('<rect width="120" height="45" fill="#FFFFFF"/><rect y="45" width="120" height="45" fill="#D00C33"/><path d="M20 45a26 26 0 0 1 52 0z" fill="#D00C33"/><path d="M20 45a26 26 0 0 0 52 0z" fill="#FFFFFF"/>') },
];

// AnswerButton, image variant (DS-03 8.2): the text variant's tokens and marks, on a picture tile.
// state: idle | pressed | locked | correct | incorrect | revealed | disabled. o.pic: svg | 'loading' | 'slow' | 'failed'.
export function imageAnswer(ctx, f, state = 'idle', o = {}) {
  const S = {
    idle: [ctx.c('answer.idle.bg'), ctx.c('answer.idle.text'), ctx.hc ? `2px solid ${ctx.c('border')}` : '0'],
    pressed: [ctx.c('answer.idle.bg'), ctx.c('answer.idle.text'), '0'],
    locked: [ctx.c('answer.locked.bg'), ctx.c('answer.locked.text'), '0'],
    correct: [ctx.c('answer.correct.bg'), ctx.c('answer.correct.text'), '0'],
    incorrect: [ctx.c('answer.incorrect.bg'), ctx.c('answer.incorrect.text'), '0'],
    revealed: [ctx.c('answer.revealed.bg'), ctx.c('answer.revealed.text'), `3px solid ${ctx.c('answer.revealed.border')}`],
    disabled: [ctx.c('answer.disabled.bg'), ctx.c('answer.disabled.text'), `2px dashed ${ctx.c('border.strong')}`],
  }[state];
  const d = px(ctx, 24, true), disc = `flex: none; display: flex; align-items: center; justify-content: center; width: ${d}px; height: ${d}px; box-sizing: border-box; border-radius: 999px;`;
  const mark = state === 'correct' || state === 'incorrect' ? `<span style="${disc} background: ${S[1]}; color: ${S[0]}">${icon(state === 'correct' ? 'check' : 'x', d * 0.62, 3.2)}</span>`
    : state === 'revealed' ? `<span style="${disc} border: 2px solid ${ctx.c('answer.revealed.mark')}; color: ${ctx.c('answer.revealed.mark')}">${icon('check', d * 0.58, 3.2)}</span>`
    : state === 'locked' ? `<span style="${disc} border: 2px solid ${S[1]}"><span style="width: ${d * 0.45}px; height: ${d * 0.45}px; border-radius: 999px; background: ${S[1]}"></span></span>`
    : `<span style="${disc} border: 2px solid ${ctx.c('answer.idle.mark')}"></span>`;
  const pic = o.pic ?? f.pic, box = `aspect-ratio: 4 / 3; box-sizing: border-box; border-radius: 12px; overflow: hidden;`;
  const media = pic === 'loading' || pic === 'slow' ? `<span aria-hidden="true" style="${box} display: flex; align-items: center; justify-content: center; background: ${ctx.c('skeleton.bg')}; color: ${ctx.c('text.secondary')}; ${ty(ctx, 'caption', { w: 700 })}">${pic === 'slow' ? 'Still loading' : ''}</span>`
    : pic === 'failed' ? `<span style="min-height: ${ctx.ax ? 273 : 126}px; box-sizing: border-box; border-radius: 12px; display: flex; flex-direction: column; gap: 4px; padding: 8px; border: 2px dashed ${ctx.c('border.strong')}; color: ${ctx.c('text.primary')}"><span style="display: flex; align-items: center; gap: 4px; ${ty(ctx, 'caption', { w: 700 })}">${icon('image', px(ctx, 14, true))}Picture not loaded</span><span style="${ty(ctx, 'footnote')} overflow-wrap: anywhere">${esc(f.alt)}</span></span>`
    : `<span role="img" aria-label="${esc(f.alt)}" style="${box} display: block; border: 1px solid ${ctx.c('border')}">${pic}</span>`;
  const veil = state === 'pressed' ? `<span aria-hidden="true" style="position: absolute; inset: 0; border-radius: 16px; background: ${ctx.c('text.primary')}; opacity: 0.12"></span>` : '';
  const cap = o.cap ? `<span style="display: block; ${ty(ctx, 'caption', { w: 700 })}">${esc(o.cap)}</span>` : '';
  return `<button role="radio" aria-checked="${['locked', 'correct', 'incorrect'].includes(state)}" ${['idle', 'pressed'].includes(state) ? '' : 'aria-disabled="true" '}style="position: relative; display: flex; flex-direction: column; gap: 8px; min-width: 0; box-sizing: border-box; padding: 8px 8px 12px; border-radius: 16px; border: ${S[2]}; background: ${S[0]}; color: ${S[1]}; text-align: left; cursor: pointer; font: inherit; ${state === 'pressed' ? 'transform: scale(0.98);' : ''}">${veil}${media}<span style="display: flex; align-items: center; gap: 8px; padding: 0 4px"><span style="flex: 1; min-width: 0; ${ty(ctx, 'headline')} overflow-wrap: anywhere">${cap}${esc(f.label)}</span>${mark}</span></button>`;
}
// The 2×2 grid; one to a row at the largest text size. tiles: [flagIndex, state, { pic, cap }]
export const imageGrid = (ctx, tiles, o = {}) => ann(ctx, o.an, `<div role="radiogroup" aria-label="Answers" style="display: grid; grid-template-columns: ${ctx.ax ? '1fr' : '1fr 1fr'}; gap: 12px">${tiles.map(([i, s, t]) => imageAnswer(ctx, FLAGS[i], s, t)).join('')}</div>`);
export const zone = (ctx, html) => `<div style="display: flex; flex-direction: column; gap: 12px; ${ctx.ax ? '' : 'margin-top: auto;'}">${html}</div>`;
export const pin = (ctx, n, label, o) => ann(ctx, n, button(ctx, label, o));

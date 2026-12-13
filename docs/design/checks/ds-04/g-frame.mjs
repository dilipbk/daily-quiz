// Helpers for boards 7, 14, 15 and 16: the session's frame around the question (start, end, pause, exit, accessibility settings).
import { tokens, ty, px, esc, icon, ann, button, mascot, phone, sessionHeader, questionCard, answers, answerButton, alertDialog, skeleton, QUIZ, marksAt } from './lib.mjs';
import { screen, explain as explainZone } from './g-choice.mjs';

const N = QUIZ.length;
// The session score before question i is answered (base, speed bonus and combo of spec §10.5; sample values).
export const POINTS = [0, 135, 271, 271, 402, 548, 694, 694, 905];
export const list = (q, state = 'idle') => q.options.map((l) => [l, state]);
const timerOf = (o) => o.timer === null ? null : { secs: 12, frac: 0.6, state: 'running', ...o.timer };

// The session screen for question i (0-based): board 8's own screen (g-choice), so every session frame is the same layout.
export function sess(ctx, i, o = {}) {
  const q = QUIZ[i];
  const s = screen(ctx, { q, i, marks: o.marks ?? marksAt(i), timer: timerOf(o), points: o.points ?? POINTS[i], mark: o.mark ?? false, pinned: o.pinned,
    zone: o.zone ?? answers(ctx, list(q, o.state), { an: o.mark ? 6 : 0, minH: o.minH }) });
  if (o.body) { s.body = o.body; s.answers = undefined; }
  return { ...s, top: (o.banner ?? '') + s.top + (o.under ?? ''), layer: o.layer };
}
// `explaining`, correct, as board 8 draws it; the timer stays where the answer stopped it.
export function explain(ctx, i, o = {}) {
  const q = QUIZ[i];
  return sess(ctx, i, { marks: marksAt(i, 'c'), points: POINTS[i + 1], timer: { secs: 14, frac: 0.7 }, ...o, zone: explainZone(ctx, q, 'correct', { mark: !!o.mark }),
    pinned: ann(ctx, o.mark ? 7 : 0, button(ctx, i === N - 1 ? 'See results' : 'Next question', { loading: o.busy })) });
}
// The pause cover: the question is hidden while the session is paused (spec §10.3; PM ruling, plan question 4).
export function cover(ctx, i, o = {}) {
  const q = QUIZ[i], ink = ctx.c('text.primary');
  return sess(ctx, i, { ...o, timer: o.timer === null ? null : { state: 'paused', ...o.timer },
    body: `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center; padding: 24px 8px">${mascot(ctx.ax ? 64 : 112, ink, ctx.c('question.ground', q.dom), 'idle')}${ann(ctx, o.mark ? 5 : 0, `<h1 style="margin: 0; ${ty(ctx, 'title1')} color: ${ink}; overflow-wrap: anywhere">${esc(o.title ?? 'Quiz paused')}</h1>`)}${ann(ctx, o.mark ? 6 : 0, `<p style="margin: 0; ${ty(ctx, 'body')} color: ${ink}; overflow-wrap: anywhere">${esc(o.line)}</p>`)}</div>`,
    pinned: ann(ctx, o.mark ? 7 : 0, button(ctx, 'Resume quiz', { icon: 'play' })) });
}
// The Leave quiz alert over the pause cover. Android order: the safe choice first; stacked at the largest size, the confirming action on top (DS-03 16.8).
export function leave(ctx, i, body, o = {}) {
  const buttons = [['Keep playing'], ['Leave quiz', o.destructive]];
  return cover(ctx, i, { ...o, line: o.line ?? `You’re on question ${i + 1} of ${N}.`, layer: alertDialog(ctx, { title: 'Leave quiz?', body, buttons: ctx.ax ? buttons.reverse() : buttons }) });
}
export const leaveBtn = (ctx) => `<button aria-label="Leave quiz" style="display: flex; align-items: center; justify-content: center; width: ${px(ctx, 48, true)}px; height: ${px(ctx, 48, true)}px; border: 0; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer">${icon('x', px(ctx, 24, true))}</button>`;
const sk = (ctx, h, r, w) => skeleton(ctx, h, r, w).replace('style="', `style="flex: none; ${ctx.hc ? `box-sizing: border-box; border: 2px solid ${ctx.c('border.strong')}; ` : ''}`);
// `loading`: the session's shape in skeleton blocks; Leave quiz works from the first frame.
export function loadingScreen(ctx, o = {}) {
  const msg = o.msg ? `<p role="status" style="margin: 0; ${ty(ctx, 'callout', { w: 600 })} color: ${ctx.c('text.primary')}">${esc(o.msg)}</p>${o.retry ? button(ctx, 'Try again', { variant: 'tertiary', start: true, icon: 'reload' }) : ''}` : '';
  return { top: `<header style="flex: none; display: flex; align-items: center; gap: 8px; padding: 8px 16px 8px 4px">${ann(ctx, o.an?.[0], leaveBtn(ctx))}<div style="flex: 1">${sk(ctx, 16, 8)}</div>${sk(ctx, 40, 20, '40px')}${sk(ctx, 20, 8, '48px')}</header>`,
    body: `<div role="progressbar" aria-busy="true" aria-label="${o.msg ? 'Still loading' : 'Loading'}" style="flex: 1; display: flex; flex-direction: column; gap: 12px">${ann(ctx, o.an?.[1], sk(ctx, 176, 24))}${ann(ctx, o.an?.[2], msg ? `<div style="display: flex; flex-direction: column; gap: 4px">${msg}</div>` : '')}<div style="margin-top: auto; display: flex; flex-direction: column; gap: 8px">${[0, 1, 2, 3].map(() => sk(ctx, 88, 16)).join('')}</div></div>` };
}
// `intro`: the 3-2-1 covers the first question (spec §9.2). The number is the `countdown` type token on the category paper.
export function intro(ctx, n, o = {}) {
  const q = QUIZ[0], fill = ctx.cat(q.dom, 'fill'), on = ctx.cat(q.dom, 'onFill'), ink = ctx.c('text.primary');
  return sess(ctx, 0, { timer: { secs: 20, frac: 1 }, mark: o.mark,
    body: `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; padding: 24px 8px">${ann(ctx, o.mark ? 5 : 0, `<h1 style="margin: 0; ${ty(ctx, 'title1')} color: ${ink}; overflow-wrap: anywhere">Today’s quiz</h1><p style="margin: 0; ${ty(ctx, 'body')} color: ${ink}">8 questions. The first one starts in</p>`)}<div role="timer" aria-label="Starts in ${n} second${n === 1 ? '' : 's'}" style="margin-top: 16px; display: flex; align-items: center; justify-content: center; width: 176px; height: 176px; box-sizing: border-box; border-radius: 28px 22px 30px 20px; background: ${fill}; color: ${on}; ${ctx.hc ? `border: 2px solid ${ink};` : ''} ${ty(ctx, 'countdown', { tnum: true })}">${n}</div></div>` });
}
// Dyslexia-friendly font (DS-03 8.4): Lexend replaces both families; tabular figures (timer, points, countdown) keep Inter.
export const lexend = (html) => html.replace(/style="([^"]*)"/g, (m, s) => s.includes('tabular-nums') ? m : `style="${s.replace(/font-family: '(Figtree|Inter)',/g, "font-family: 'Lexend', '$1',")}"`);
// Larger answer buttons (DS-03 8.4): 96 high, the label one step up.
export const largerAnswers = (ctx, q, o = {}) => answers(ctx, list(q, o.state), { minH: tokens.size.answerLarger, an: o.an }).replaceAll(ty(ctx, 'headline'), ty(ctx, 'title3'));
// TimerBar alone (DS-03 9.2): no ring; the seconds sit in a fixed slot at the bar's end.
export function timerBarAlone(ctx, t) {
  const warn = t.state === 'warning', col = warn ? ctx.c('timer.warning') : ctx.c('timer.running');
  return `<div role="timer" aria-label="Timer, ${t.secs} second${t.secs === 1 ? '' : 's'} left" style="flex: none; display: flex; align-items: center; gap: 8px; padding: 0 16px 8px"><div style="flex: 1; height: ${warn ? 8 : 6}px; border-radius: 999px; overflow: hidden; background: ${ctx.c('timer.track')}; ${ctx.hc ? `outline: 2px solid ${ctx.c('border.strong')};` : ''}"><div style="width: ${Math.round((t.frac ?? 0.6) * 100)}%; height: 100%; background: ${col}"></div></div><span style="flex: none; width: 24px; text-align: right; color: ${ctx.c('text.primary')}; ${ty(ctx, 'footnote', { w: 700, tnum: true })}">${t.secs}</span></div>`;
}
// A stand-in for the screen reader's focus box (the system draws its own); board furniture.
export const srFocus = (ctx, html) => `<div data-furniture style="border-radius: 30px; outline: 3px solid ${ctx.c('focus.ring')}; outline-offset: 3px">${html}</div>`;
// Tablet, landscape (spec §9.2): question left, answers right, key hints 1 to 4. Drawn at 1280 × 800 dp, shown at 67.5%.
export function tablet(ctx, i, focus = 1) {
  const q = QUIZ[i], ink = ctx.c('text.primary');
  const hint = (n) => `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; box-sizing: border-box; border-radius: 8px; border: 2px solid ${ctx.c('border.strong')}; color: ${ink}; ${ty(ctx, 'footnote', { w: 700, tnum: true })}">${n}</span>`;
  const rows = q.options.map((l, k) => `<div style="display: flex; align-items: center; gap: 12px">${hint(k + 1)}<div style="flex: 1; border-radius: 16px; ${k === focus ? `outline: 3px solid ${ctx.c('focus.ring')}; outline-offset: 3px;` : ''}">${answerButton(ctx, l, k === focus ? 'selected' : 'idle')}</div></div>`).join('');
  return `<div style="width: 864px; height: 540px"><div data-phone style="position: relative; width: 1280px; height: 800px; transform: scale(0.675); transform-origin: 0 0; box-sizing: border-box; display: flex; flex-direction: column; background: ${ctx.c('question.ground', q.dom)}; color: ${ink}; border-radius: 24px; outline: 1px solid #A9A6B5; overflow: hidden"><div aria-hidden="true" style="flex: none; height: 24px"></div>${sessionHeader(ctx, { dom: q.dom, marks: marksAt(i), timer: { secs: 12, frac: 0.6, state: 'running' }, points: POINTS[i], an: [1, 2, 3, 4] })}<main data-scroll style="flex: 1; display: grid; grid-template-columns: 45fr 55fr; align-content: center; gap: 12px 32px; padding: 24px 32px 32px; min-height: 0">${ann(ctx, 5, questionCard(ctx, { dom: q.dom, at: i + 1, n: N, text: q.text }), 'display: grid; min-width: 0')}${ann(ctx, 6, `<div role="radiogroup" aria-label="Answers" style="display: flex; flex-direction: column; gap: 12px">${rows}</div>`, 'min-width: 0')}<span></span><p style="margin: 0 0 0 44px; ${ty(ctx, 'footnote')} color: ${ctx.c('text.secondary')}">Press 1 to 4 to choose, Enter to answer, Esc to leave.</p></main></div></div>`;
}
export { phone };

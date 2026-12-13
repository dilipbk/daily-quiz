// Group "review": helpers for boards 18 (Review answers) and 19 (Share). Layouts of DS-03 parts; ShareCard and its text version follow DS-03 14.3 and 14.5.
import { phone, mkCtx, ty, px, esc, icon, ann, line, cells, tokens, CAT_ICON, QUIZ, RESULT, DAILY, answerButton, orderingRow, explanation, button, mascot, fan, offlineBanner } from './lib.mjs';

// A fixed-height frame whose list scrolls: the probe skips its height check, the phone clips the rest.
export const scrollPhone = (ctx, s) => phone(ctx, { ...s, bodyStyle: `${s.bodyStyle ?? ''} overflow: hidden;` }).replace('<main data-scroll', '<main data-scroll data-scrolls="1"');

// Stand-ins for the question's pictures (QT-01 media); alt text is the country's name only after the answer is known.
const FLAG = {
  Japan: '<rect width="60" height="40" fill="#FFFFFF"/><circle cx="30" cy="20" r="12" fill="#BC002D"/>',
  Bangladesh: '<rect width="60" height="40" fill="#006A4E"/><circle cx="27" cy="20" r="12" fill="#F42A41"/>',
  Palau: '<rect width="60" height="40" fill="#4AADD6"/><circle cx="26" cy="20" r="12" fill="#FFDE00"/>',
  Greenland: '<rect width="60" height="20" fill="#FFFFFF"/><rect y="20" width="60" height="20" fill="#D00C33"/><path d="M10 20a12 12 0 0 1 24 0z" fill="#D00C33"/><path d="M10 20a12 12 0 0 0 24 0z" fill="#FFFFFF"/>',
};
export const flag = (ctx, name, w = 60) => `<svg role="img" aria-label="Flag of ${name}" width="${w}" height="${Math.round(w * 2 / 3)}" viewBox="0 0 60 40" style="flex: none; border-radius: 4px; outline: 1px solid ${ctx.c('border.strong')}">${FLAG[name]}</svg>`;

// QuestionView, compact (DS-03 8.3 at list size): the category paper with the counter and the question as a heading.
export function qPaper(ctx, i) {
  const q = QUIZ[i], fill = ctx.cat(q.dom, 'fill'), on = ctx.cat(q.dom, 'onFill');
  return `<div style="box-sizing: border-box; padding: 16px; border-radius: 21px 17px 23px 15px; background: ${fill}; color: ${on}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''} display: flex; flex-direction: column; gap: 4px"><p style="margin: 0; display: flex; align-items: center; gap: 8px; ${ty(ctx, 'footnote', { w: 600 })}">${icon(CAT_ICON[q.dom], px(ctx, 16, true))}<span>Question ${i + 1} of ${QUIZ.length} · ${tokens.category[q.dom].label}</span></p><h3 style="margin: 0; ${ty(ctx, 'headline', { w: 700 })} overflow-wrap: anywhere">${esc(q.text)}</h3></div>`;
}
// The image AnswerButton's result states at list size (DS-03 8.2): picture, name, mark. Same tokens as AnswerButton.
function imageRow(ctx, name, state, sub) {
  const [bg, fg, border] = state === 'incorrect' ? [ctx.c('answer.incorrect.bg'), ctx.c('answer.incorrect.text'), '0'] : state === 'correct' ? [ctx.c('answer.correct.bg'), ctx.c('answer.correct.text'), '0'] : [ctx.c('answer.revealed.bg'), ctx.c('answer.revealed.text'), `3px solid ${ctx.c('answer.revealed.border')}`];
  const d = px(ctx, 24, true), ic = icon(state === 'incorrect' ? 'x' : 'check', d * 0.62, 3.2);
  const mark = state === 'revealed' ? `<span style="flex: none; display: flex; align-items: center; justify-content: center; width: ${d}px; height: ${d}px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${ctx.c('answer.revealed.mark')}; color: ${ctx.c('answer.revealed.mark')}">${ic}</span>` : `<span style="flex: none; display: flex; align-items: center; justify-content: center; width: ${d}px; height: ${d}px; border-radius: 999px; background: ${fg}; color: ${bg}">${ic}</span>`;
  return `<div style="display: flex; align-items: center; gap: 12px; min-height: 64px; box-sizing: border-box; padding: 8px 16px 8px 12px; border-radius: 16px; border: ${border}; background: ${bg}; color: ${fg}; ${ctx.ax ? 'flex-wrap: wrap;' : ''}">${ctx.ax ? `<span style="flex: 0 0 100%; display: flex">${flag(ctx, name, 84)}</span>` : flag(ctx, name)}<span style="flex: 1; min-width: 0; ${ty(ctx, 'headline')} overflow-wrap: anywhere"><span style="display: block; ${ty(ctx, 'footnote', { w: 600 })}">${esc(sub)}</span>${esc(name)}</span>${mark}</div>`;
}
const small = (ctx, t) => `<p style="margin: 4px 0 0; ${ty(ctx, 'footnote', { w: 600 })} color: ${ctx.c('text.secondary')}">${esc(t)}</p>`;
// One review item (RES-03): the question, the player's answer, the correct answer, the explanation, the source, Report a problem.
// res: 'c' | 'i' | 't' (timed out, no answer). o: pick (the player's wrong answer), order (the player's order), an (annotation numbers [question, answer, panel]).
export function item(ctx, i, res = RESULT[i], o = {}) {
  const q = QUIZ[i], an = o.an ?? [];
  const row = (label, st, sub) => q.type === 'image_choice' ? imageRow(ctx, label, st, sub) : answerButton(ctx, label, st, { minH: 64, sub });
  // No answer: AnswerButton's disabled tokens without the choice mark, so it never reads as an option.
  const none = `<div style="display: flex; flex-direction: column; justify-content: center; min-height: 64px; box-sizing: border-box; padding: 8px 16px 8px 20px; border-radius: 16px; border: 2px dashed ${ctx.c('border.strong')}; background: ${ctx.c('answer.disabled.bg')}; color: ${ctx.c('answer.disabled.text')}; ${ty(ctx, 'headline')}"><span style="display: block; ${ty(ctx, 'footnote', { w: 600 })}">Your answer</span>No answer</div>`;
  let rows;
  if (q.type === 'ordering') {
    const order = res === 'c' ? q.answer : o.order;
    rows = small(ctx, 'Your order') + order.map((l, k) => { const at = q.answer.indexOf(l) + 1, ok = at === k + 1; return orderingRow(ctx, l, k + 1, ok ? 'correct' : 'incorrect', { of: order.length, right: at, sub: ok ? undefined : `Belongs at ${at}` }); }).join('');
  } else if (res === 'c') rows = row(o.pick ?? q.answer, 'correct', 'Your answer');
  else rows = (res === 't' ? none : row(o.pick, 'incorrect', 'Your answer')) + row(q.answer, 'revealed', 'Correct answer');
  const panel = explanation(ctx, { verdict: res === 'c' ? 'correct' : res === 't' ? 'timeout' : 'incorrect', head: res === 'c' ? 'Correct' : res === 't' ? 'Time’s up' : 'Incorrect', answerLine: o.answerLine, body: q.why, source: q.source });
  return `<article style="display: flex; flex-direction: column; gap: 8px; padding-bottom: 12px">${ann(ctx, an[0], qPaper(ctx, i))}${ann(ctx, an[1], `<div style="display: flex; flex-direction: column; gap: 8px">${rows}</div>`)}${ann(ctx, an[2], panel)}</article>`;
}
// The summary that opens the list: the score in words and the result grid.
export function summary(ctx, marks, text) {
  const right = marks.filter((m) => m === 'c').length;
  return `<div style="display: flex; flex-direction: column; gap: 8px; padding: 4px 0 8px"><h2 style="margin: 0; ${ty(ctx, 'title2', { tnum: true })} color: ${ctx.c('text.primary')}">${right} of ${marks.length} correct</h2>${cells(ctx, marks.map((m) => m === 'c' ? 'c' : 'i'), ctx.c('text.primary'), ctx.c('bg'))}${line(ctx, 'callout', esc(text), { color: ctx.c('text.secondary') })}</div>`;
}

// ---------- share (DLY-05) ----------
// ShareCard (DS-03 14.3): a fixed image drawn with Skia; it follows the theme, never the text size. format: portrait (4:5) | square.
export function shareCard(ctx0, o = {}) {
  const ctx = ctx0.ax ? mkCtx('L') : ctx0, doms = o.doms ?? DAILY, marks = o.marks ?? RESULT, n = doms.length, sq = o.format === 'square';
  const W = 360, H = sq ? 360 : 450, k = (o.w ?? W) / W, ink = ctx.c('text.primary'), right = marks.filter((m) => m === 'c').length;
  // Portrait: one row up to 5, then two rows; square: one row. The squares take the card's width (DS-03 14.3).
  const cols = sq || n <= 5 ? n : Math.ceil(n / 2), s = Math.min(sq ? 57 : 72, Math.floor((312 - (cols - 1) * 6) / cols));
  const cell = (m, d) => m === 'c' ? `<span style="display: flex; align-items: center; justify-content: center; width: ${s}px; height: ${s}px; box-sizing: border-box; border-radius: 8px; border: 2px solid ${ink}; background: ${ctx.cat(d, 'fill')}; color: ${ctx.cat(d, 'onFill')}">${icon('check', s * 0.6, 3)}</span>` : `<span style="display: flex; align-items: center; justify-content: center; width: ${s}px; height: ${s}px; box-sizing: border-box; border-radius: 8px; border: 2px solid ${ink}; color: ${ink}">${icon('x', s * 0.6, 3)}</span>`;
  const grid = `<div style="display: grid; grid-template-columns: repeat(${cols}, ${s}px); gap: 6px">${marks.map((m, i) => cell(m, doms[i])).join('')}</div>`;
  const label = `Share image preview: ${o.kind ?? 'Global Daily'}, December 13, 2026, ${right} of ${n}, ${o.streak ?? 13}-day streak.`;
  return `<div role="img" aria-label="${label}" style="flex: none; width: ${Math.round(W * k)}px; height: ${Math.round(H * k)}px; border-radius: 16px; overflow: hidden; outline: ${ctx.hc ? 2 : 1}px solid ${ctx.hc ? ink : ctx.c('border.strong')}"><div aria-hidden="true" style="width: ${W}px; height: ${H}px; transform: scale(${k}); transform-origin: top left; box-sizing: border-box; padding: 24px; display: flex; flex-direction: column; gap: ${sq ? 12 : 16}px; background: ${ctx.c('bg')}; color: ${ink}">
<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="${ty(ctx, 'title3', { w: 800 })}">Octoday</span><span style="${ty(ctx, 'footnote')} color: ${ctx.c('text.secondary')}">Dec 13, 2026</span></div>
<div style="display: flex; flex-direction: column; padding: ${sq ? '8px 16px' : '12px 16px'}; border-radius: 28px 22px 30px 20px; background: ${ctx.c('brand')}; color: ${ctx.c('brand.contrast')}; ${ctx.hc ? `border: 2px solid ${ink};` : ''}"><span style="${ty(ctx, 'headline')} overflow-wrap: anywhere">${esc(o.kind ?? 'Global Daily')}</span><span style="${ty(ctx, 'display', { tnum: true })}">${right} of ${n}</span></div>
${grid}
<div style="margin-top: auto; display: flex; align-items: flex-end; justify-content: space-between; gap: 8px"><div style="display: flex; flex-direction: column; gap: 4px"><span style="display: flex; align-items: center; gap: 6px; ${ty(ctx, 'headline')}"><span style="display: flex; color: ${ctx.c('streak')}">${icon('flame', 20, 2.4)}</span>${o.streak ?? 13}-day streak</span><span style="${ty(ctx, 'footnote', { w: 600 })} white-space: nowrap">octoday.app</span></div><div style="display: flex; flex-direction: column; align-items: center; width: 100px">${mascot(sq ? 48 : 64, ink, ctx.c('bg'), 'celebrate')}<div style="display: flex; margin-top: ${sq ? -20 : -27}px">${fan(ctx, doms, 100, ink)}</div></div></div>
</div></div>`;
}
// The text version (DS-03 14.5): a sentence-like header, the result in words, the symbol grid, the streak, the link.
export function shareText(ctx, o = {}) {
  const marks = o.marks ?? RESULT, n = marks.length, right = marks.filter((m) => m === 'c').length;
  const lines = [`Octoday ${o.kind ?? 'Global Daily'}, December 13, 2026`, `${right} of ${n}: ${right} right, ${n - right} wrong`];
  const box = ctx.ax ? `padding: 12px 0; border-top: 2px solid ${ctx.c('border.strong')}; border-bottom: 2px solid ${ctx.c('border.strong')};` : `padding: 12px 16px; border-radius: 16px; background: ${ctx.c('surface.sunken')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border')};` : ''}`;
  return `<div aria-label="Text version" style="display: flex; flex-direction: column; gap: 2px; ${box} color: ${ctx.c('text.primary')}">${lines.map((l) => line(ctx, 'body', esc(l))).join('')}<p style="margin: 0; ${ty(ctx, 'code')} letter-spacing: 0.1em">${marks.map((m) => m === 'c' ? '■' : '⊠').join('')}</p>${line(ctx, 'body', `${o.streak ?? 13}-day streak`)}<p style="margin: 0; ${ty(ctx, 'body', { w: 600 })} white-space: nowrap">octoday.app</p></div>`;
}
const sheetTitle = (ctx, t) => `<h2 style="margin: 0; ${ty(ctx, 'title3', { w: 700 })} color: ${ctx.c('text.primary')}">${esc(t)}</h2>`;
const handle = (ctx) => `<button aria-label="Drag handle" style="align-self: center; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; cursor: pointer"><span style="width: 32px; height: 4px; border-radius: 2px; background: ${ctx.c('border.strong')}"></span></button>`;
// What sits behind the sheet: the settled results (board 17), reduced to its score. A stand-in; board 17 is the source.
const behind = (ctx, o = {}) => ({ top: o.offline ? offlineBanner(ctx, 'You’re offline. Your result is saved on this phone.') : '', body: `<div aria-hidden="true" style="display: flex; flex-direction: column; align-items: center; gap: 8px; padding-top: 24px">${mascot(72, ctx.c('text.primary'), ctx.c('bg'), 'celebrate')}<p style="margin: 0; ${ty(ctx, 'display', { tnum: true })}">${o.score ?? '6 of 8'} correct</p></div>` });
// The share step: a native bottom sheet (DS-03 16.3) over the results. At the largest text it opens at its full-height detent, the primary pinned.
// parts: array of html blocks; primary: the one button.
export function shareStep(ctx, parts, primary, o = {}) {
  const content = [ann(ctx, o.an, sheetTitle(ctx, 'Share your result')), ...parts];
  if (ctx.ax) return phone(ctx, { bg: ctx.c('surface.raised'), top: `<div style="display: flex; flex-direction: column">${handle(ctx)}</div>`, body: content.join(''), pinned: primary });
  const layer = `<div data-layer style="position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; background: rgba(0,0,0,0.5); z-index: 10"><div role="dialog" aria-label="Share your result" style="display: flex; flex-direction: column; gap: 12px; padding: 0 16px 24px; border-radius: 28px 28px 0 0; background: ${ctx.c('surface.raised')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''} color: ${ctx.c('text.primary')}">${handle(ctx)}${content.join('')}${primary}</div>${o.over ?? ''}</div>`;
  return phone(ctx, { ...behind(ctx, o), layer });
}
export const center = (html) => `<div style="display: flex; justify-content: center">${html}</div>`;
export const caption = (ctx, t) => line(ctx, 'footnote', esc(t), { color: ctx.c('text.secondary') });
export const notice = (ctx, title, body) => `<div style="display: flex; flex-direction: column; gap: 4px"><h3 style="margin: 0; display: flex; align-items: flex-start; gap: 8px; ${ty(ctx, 'headline', { w: 700 })} color: ${ctx.c('text.primary')}"><span aria-hidden="true" style="display: flex; align-items: center; height: ${px(ctx, tokens.type.scale.headline.line)}px">${icon('alert', px(ctx, 20, true))}</span><span style="min-width: 0; overflow-wrap: anywhere">${esc(title)}</span></h3>${line(ctx, 'callout', esc(body), { color: ctx.c('text.secondary') })}</div>`;
// The Android Sharesheet: the system's, drawn only so the flow has an end. Never ships.
export function systemShare(ctx, thumb) {
  const N = "font-family: 'Roboto', system-ui, sans-serif;";
  const app = (l) => `<span style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; ${N} font-size: 12px; line-height: 16px; color: ${ctx.c('text.secondary')}"><span style="width: 48px; height: 48px; border-radius: 24px; background: ${ctx.c('surface.sunken')}; border: 1px solid ${ctx.c('border.strong')}"></span>${l}</span>`;
  return `<div aria-hidden="true" data-layer style="position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; background: rgba(0,0,0,0.5); z-index: 11"><div style="display: flex; flex-direction: column; gap: 20px; padding: 12px 16px 32px; border-radius: 28px 28px 0 0; background: ${ctx.c('surface.raised')}; color: ${ctx.c('text.primary')}"><span style="align-self: center; width: 32px; height: 4px; border-radius: 2px; background: ${ctx.c('border.strong')}"></span><div style="display: flex; align-items: center; gap: 12px">${thumb}<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; ${N}"><span style="font-size: 16px; line-height: 24px">Octoday Global Daily, December 13, 2026</span><span style="font-size: 14px; line-height: 20px; color: ${ctx.c('text.secondary')}">1 image and text</span></span></div><div style="display: flex; gap: 8px">${['Messages', 'Gmail', 'Copy', 'Quick Share'].map(app).join('')}</div></div></div>`;
}

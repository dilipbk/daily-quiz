// Result group (boards 6 and 7): the verdict on DS-04's results and the comparison screen.
import { parts, appBar, more, menu, h, p, tag, button, ann, icon, ty, esc, px } from './g-compete.mjs';
import { results, marks } from '../ds-04/g-results.mjs';
import { RESULT } from '../ds-04/lib.mjs';

export const N = {
  'Role, label, state': 'The verdict is a heading read with its tag: “You won. You won against Amira, 1,020 points to 860.” Won, lost and draw differ in words and icon (A11Y-05). Each player’s result grid is one image with its label in words. Each question row is one item.',
  'Focus and announcements': 'Focus starts on the verdict. A result that syncs while the screen is open replaces the waiting line in place and the new verdict is announced politely.',
  'Haptics and sound': 'selection on See the comparison, Challenge back and Rematch; the results’ own buttons as DS-04 17 (tap on Next quiz, selection on Review answers, Share result and Challenge a friend). No sound beyond DS-04’s results.',
  'Motion': 'Results reveal as DS-04 board 17 (RES-01). The comparison fades in (opacity, base); its marks appear without movement.',
  'Reduce Motion': 'As DS-04 17’s Reduce Motion frame; fades of 150 ms.',
  'Reach and targets': 'Buttons 48 to 56 dp, full width. Next quiz stays the pinned primary on the results (RES-02, q16); Challenge back is pinned on the comparison, in the thumb zone.',
  'Tokens and components': 'DS-04 results (board 17): ResultSummary 14.2, the result grid (progress.correct / incorrect marks), XPBar 12.2; StatusTag 10.7, Button 13.1, native header and menu 16.2, 16.4.',
};
const AMIRA = ['c', 'i', 'i', 'c', 'c', 'i', 'c', 'c'];
export const verdict = (ctx, t, kind, ic, title, line, cta) => ann(ctx, 1, `<section aria-label="Challenge result" style="display: flex; flex-direction: column; gap: 8px; padding: 16px; border-radius: 16px; background: ${ctx.c('card.bg')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border')};` : ''}">${tag(ctx, t, kind, ic)}<h2 style="margin: 0; ${ty(ctx, 'title3', { tnum: true })} overflow-wrap: anywhere">${esc(title)}</h2>${line ? `<p style="margin: 0; ${ty(ctx, 'callout', { tnum: true })} color: ${ctx.c('text.secondary')}">${esc(line)}</p>` : ''}${cta ? button(ctx, cta, { variant: 'secondary', size: 'M' }) : ''}</section>`);
export const res = (ctx, v, o = {}) => { // The results keep DS-04's streak row (RES-01, STK-01) and actions (RES-02); the summary scrolls above the pinned Next quiz.
  const r = results(ctx, { kind: 'Amira K.’s challenge · World capitals', rank: null, ...o }); return { ...r, body: v + r.body, bodyStyle: 'overflow: hidden" data-scrolls="1' }; };
const QS = [['Australia', 4, 6], ['Canada', 3, 9], ['Brazil', 7, 5], ['Turkey', 5, 6], ['Nigeria', 6, 8], ['New Zealand', 4, 7], ['Switzerland', 9, 6], ['Morocco', 5, 5]];
const mk = (ctx, ok) => `<span style="display: inline-flex; align-items: center; gap: 4px; color: ${ctx.c(ok ? 'success' : 'error')}">${icon(ok ? 'check' : 'x', px(ctx, 16, true), 3)}</span>`;
const qRow = (ctx, [c, a, b], i, opp) => `<div role="listitem" style="display: flex; flex-direction: column; gap: 2px; padding: 8px 0; border-top: 1px solid ${ctx.c('border')}"><span style="${ty(ctx, 'callout', { w: 600 })}">${i + 1}. Capital of ${esc(c)}</span><span style="display: flex; flex-wrap: wrap; gap: 4px 16px; ${ty(ctx, 'footnote', { tnum: true })} color: ${ctx.c('text.secondary')}"><span style="display: inline-flex; gap: 4px">${mk(ctx, RESULT[i] === 'c')}You: ${RESULT[i] === 'c' ? 'correct' : 'incorrect'}, ${a} sec</span>${opp ? `<span style="display: inline-flex; gap: 4px">${mk(ctx, AMIRA[i] === 'c')}Amira: ${AMIRA[i] === 'c' ? 'correct' : 'incorrect'}, ${b} sec</span>` : ''}</span></div>`;
const stat = (ctx, rows, opp) => `<div role="table" style="display: grid; overflow-wrap: anywhere; grid-template-columns: ${ctx.ax ? '1fr' : `minmax(0, 1fr) minmax(0, 1fr)${opp ? ' minmax(0, 1fr)' : ''}`}; gap: 4px 12px; ${ty(ctx, 'footnote', { tnum: true })}">${(ctx.ax ? rows.flatMap(([l, a, b]) => [`<span><b>${l}</b>: you ${a}${opp ? `, Amira ${b}` : ''}</span>`]) : [['', 'You', 'Amira'], ...rows].flatMap(([l, a, b], i) => [`<span style="color: ${ctx.c('text.secondary')}">${l}</span>`, `<span style="font-weight: ${i ? 600 : 700}">${a}</span>`, ...(opp ? [`<span style="font-weight: ${i ? 600 : 700}">${b}</span>`] : [])])).join('')}</div>`;
export const comparison = (ctx, o = {}) => { const opp = o.opp !== false;
  return { top: appBar(ctx, 'Comparison', { back: true, an: 0, trail: opp ? more(ctx, 'More options for the challenge with Amira K.', 0) : '' }),
    body: [verdict(ctx, ...(opp ? ['You won', 'positive', null, 'You won against Amira', '1,020 points to 860. Points decide; time breaks no tie.'] : ['Expired', 'neutral', null, 'No one accepted', 'Your challenge has ended.'])),
      ann(ctx, 2, stat(ctx, [['Points', '1,020', '860'], ['Correct', '6 of 8', '5 of 8'], ['Time', '1 min, 40 sec', '2 min, 5 sec']], opp)),
      ann(ctx, 3, `<div style="display: flex; flex-direction: column; gap: 6px"><span style="${ty(ctx, 'footnote', { w: 700 })}">You</span>${marks(ctx, RESULT)}${opp ? `<span style="${ty(ctx, 'footnote', { w: 700 })}">Amira</span>${marks(ctx, AMIRA)}` : ''}</div>`),
      ann(ctx, 4, `<div role="list" aria-label="Each question" style="display: flex; flex-direction: column">${QS.map((q, i) => qRow(ctx, q, i, opp)).join('')}</div>`)].join(''),
    bodyStyle: 'overflow: hidden" data-scrolls="1', pinned: ann(ctx, 5, button(ctx, opp ? 'Challenge back' : 'Start a new challenge', { variant: 'secondary' })), layer: o.layer }; };


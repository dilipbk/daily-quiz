// DS-04 board generator: tokens.json in, .dc.html boards out. Every colour on a phone is a token.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../../..');
export const OUT = path.join(HERE, 'out');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const tokens = JSON.parse(fs.readFileSync(`${REPO}/docs/design/tokens.json`, 'utf8'));

// ---------- theme and type ----------
const prim = (ref) => { const [r, s] = ref.replace(/[{}]/g, '').split('.'); return tokens.primitive[r][s]; };
export function mkCtx(v) { // v: L | D | HC | AX
  const name = { L: 'light', D: 'dark', HC: 'hcLight', AX: 'light' }[v];
  const sem = tokens.semantic[name];
  const c = (key, dom) => {
    let k = key;
    if (sem[k] === undefined) {
      let comp = tokens.component[k];
      if (comp === undefined) throw new Error('no token ' + key);
      if (typeof comp === 'object') comp = comp[name];
      if (comp === 'none') return 'transparent';
      k = comp;
    }
    if (dom) k = k.replace('<domain>', dom);
    if (k.includes('<domain>')) throw new Error('domain needed for ' + key);
    if (sem[k] === undefined) return c(k, dom);
    return prim(sem[k]);
  };
  const cat = (dom, part) => prim(sem[`category.${dom}.${part}`]);
  return { v, name, ax: v === 'AX', hc: v === 'HC', dark: v === 'D', mark: v === 'L', c, cat };
}
const FLOAT = tokens.elevation.float; // dark and high contrast have none: the surface or the border is the lift
const FAM = { display: "'Figtree', 'Inter', 'Noto Sans', system-ui, sans-serif", text: "'Inter', 'Noto Sans', system-ui, sans-serif", mono: "ui-monospace, 'Roboto Mono', monospace", native: "'Roboto', system-ui, sans-serif" };
// Largest text: the bigger of AX5 and 200% per token; chrome caps at 1.6x (DS-03 decision 7).
export function ty(ctx, tok, o = {}) {
  const s = tokens.type.scale[tok];
  let size = s.size, line = s.line;
  if (ctx.ax && tok !== 'countdown') { const f = o.chrome ? 1.6 : Math.max(s.ax5, 2 * s.size) / s.size; size = Math.round(s.size * f); line = Math.round(s.line * f); }
  return `font-family: ${FAM[o.native ? 'native' : s.family]}; font-size: ${size}px; line-height: ${line}px; font-weight: ${o.w ?? s.weight};${o.tnum ? ' font-variant-numeric: tabular-nums;' : ''}`;
}
export const px = (ctx, n, chrome) => Math.round(n * (ctx.ax ? (chrome ? 1.6 : 2) : 1));
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------- icons (inline stroke SVG, never emoji) ----------
const IC = {
  x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5', play: 'M8 5.5v13l10.5-6.5z', pause: 'M8.5 5v14M15.5 5v14',
  share: 'M12 15V4M8 7.5l4-4 4 4M6 11.5v7A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5v-7',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  cloudUp: 'M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5a4 4 0 0 1-.5 7.97M12 20v-7.5M9 15l3-3 3 3',
  alert: 'M12 4l9 15.5H3zM12 10v4.5M12 17.2v.1', offline: 'M3 3l18 18M5 12.5a10 10 0 0 1 4-2.6M19 12.5a10 10 0 0 0-5.5-3M8.5 16a5 5 0 0 1 7 0M12 19.5v.1',
  chevron: 'M9 5l7 7-7 7', flask: 'M9 3h6M10 3v6l-4.6 8.2A2 2 0 0 0 7.2 20h9.6a2 2 0 0 0 1.8-2.8L14 9V3M7.8 14.5h8.4',
  column: 'M5 20h14M6 8h12M8 8v12M12 8v12M16 8v12M12 3l7 5H5z', globe: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17',
  palette: 'M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8H18a3 3 0 0 0 2.5-3.5A8.5 8.5 0 0 0 12 3.5zM8 11v.1M11 7.5v.1M15.5 8.5v.1',
  ball: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM5 7.5c4 2 4 7 0 9M19 7.5c-4 2-4 7 0 9', leaf: 'M5 19c0-9 5-14 14-14 0 9-5 14-14 14zM5 19l8-8',
  pot: 'M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM3 10h18M9 6c0-1.5 1.5-1.5 1.5-3M13.5 6c0-1.5 1.5-1.5 1.5-3', letters: 'M4 18l4-11 4 11M5.5 14.5h5M15 18v-7M15 14.5a3 3 0 1 1 6 0V18',
  flame: 'M12 3c.5 3.2 4.5 5 4.5 9.5A4.5 4.5 0 0 1 12 17a4.5 4.5 0 0 1-4.5-4.5c0-1.7.8-2.8 1.7-3.8.3 1.3 1 2 1.8 2.3C10.500 8 11 5 12 3zM8.5 20.5h7',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z', bolt: 'M13 3L5 13.5h6L10 21l8-10.500h-6z',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', grip: 'M9 6v.1M15 6v.1M9 12v.1M15 12v.1M9 18v.1M15 18v.1', reload: 'M19 12a7 7 0 1 1-2.5-5.400M19 4v4h-4',
  user: 'M12 5.400a3.600 3.600 0 1 0 0 7.200 3.600 3.600 0 0 0 0-7.200zM5 19.500c1-3.400 3.600-5 7-5s6 1.600 7 5', calendar: 'M7 3.500h10A3.500 3.500 0 0 1 20.500 7v10A3.500 3.500 0 0 1 17 20.500H7A3.500 3.500 0 0 1 3.500 17V7A3.500 3.500 0 0 1 7 3.500zM3.500 10h17M8 3v4M16 3v4',
  search: 'M11 4.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM16 16l4.500 4.500', trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5c0 2.400 1.200 3.800 3.200 4M16 6h3c0 2.400-1.200 3.800-3.200 4M12 13v4M8.500 20h7',
  back: 'M19 12H5M11 6l-6 6 6 6', flag: 'M6 21V4M6 5h11l-2 4 2 4H6', snow: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9', lock: 'M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3', link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  image: 'M5 5h14v14H5zM5 16l4.500-4.500 4 4 2.500-2.500 3 3M15 9.500v.1', keyboard: 'M3.500 7h17v10h-17zM7 10.500v.1M10.500 10.500v.1M14 10.500v.1M17 10.500v.1M8 14h8', dots: 'M12 5.500v.1M12 12v.1M12 18.500v.1',
};
export const icon = (n, size = 20, sw = 2, extra = '') => { if (!IC[n]) throw new Error('no icon ' + n); return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none; ${extra}"><path d="${IC[n]}"/></svg>`; };
export const CAT_ICON = { science: 'flask', history: 'column', geography: 'globe', arts: 'palette', sports: 'ball', nature: 'leaf', food: 'pot', words: 'letters' };

// ---------- mascot (stand-in until DS-12) ----------
export function mascot(size, body, eyes, pose = 'idle') {
  const arms = { idle: 'M22 88q-8 12 2 20M40 96q-4 12 4 16M60 98v16M80 96q4 12-4 16M98 88q8 12-2 20', celebrate: 'M20 80q-14-10-12-26M40 96q-4 12 4 16M60 98v16M80 96q4 12-4 16M100 80q14-10 12-26', sad: 'M22 92q-12 6-16 16M40 98q-6 8-14 12M60 100v12M80 98q6 8 14 12M98 92q12 6 16 16', sleeping: 'M22 92q-12 6-16 16M40 98q-6 8-14 12M60 100v12M80 98q6 8 14 12M98 92q12 6 16 16' }[pose];
  const face = pose === 'sleeping' ? `<path d="M92 14h10l-10 12h10M106 2h7l-7 8h7" fill="none" stroke="${body}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M38 52q8 7 16 0M66 52q8 7 16 0" fill="none" stroke="${eyes}" stroke-width="4.5" stroke-linecap="round"/>`
    : pose === 'celebrate' ? `<path d="M38 54q8-9 16 0M66 54q8-9 16 0" fill="none" stroke="${eyes}" stroke-width="4.5" stroke-linecap="round"/><path d="M50 68q10 9 20 0" fill="none" stroke="${eyes}" stroke-width="4" stroke-linecap="round"/>`
    : `<ellipse cx="46" cy="50" rx="9" ry="11" fill="${eyes}"/><ellipse cx="74" cy="50" rx="9" ry="11" fill="${eyes}"/><circle cx="48" cy="${pose === 'sad' ? 56 : 53}" r="4.5" fill="${body}"/><circle cx="76" cy="${pose === 'sad' ? 56 : 53}" r="4.5" fill="${body}"/>${pose === 'sad' ? `<path d="M52 74q8-6 16 0" fill="none" stroke="${eyes}" stroke-width="4" stroke-linecap="round"/>` : ''}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true" style="flex: none; overflow: visible; display: block"><path d="${arms}" fill="none" stroke="${body}" stroke-width="11" stroke-linecap="round"/><path d="M18 92C18 20 102 20 102 92Z" fill="${body}"/>${face}</svg>`;
}
// The Global Daily of the boards: 8 questions over five domains (DLY-01).
export const DAILY = ['science', 'history', 'geography', 'arts', 'sports', 'science', 'history', 'geography'];
export const DAILY5 = ['food', 'words', 'nature', 'food', 'words'];
export function fan(ctx, doms, w = 112, edge) {
  const n = doms.length, step = 70 / (n - 1 || 1);
  return `<svg width="${w}" height="${Math.round(w * 64 / 150)}" viewBox="0 0 150 64" aria-hidden="true" style="flex: none; overflow: visible">${doms.map((d, i) => `<rect x="64" y="6" width="22" height="30" rx="4" fill="${ctx.cat(d, 'fill')}" stroke="${edge}" stroke-width="1.5" transform="rotate(${(-35 + i * step).toFixed(1)} 75 96)"/>`).join('')}</svg>`;
}

// ---------- board furniture ----------
export const ann = (ctx, n, html, style = '') => ctx.mark && n ? `<div style="position: relative; ${style}">${html}<span data-ann aria-hidden="true" style="position: absolute; top: -6px; left: -15px; display: flex; align-items: center; justify-content: center; width: 16px; height: 16px; border-radius: 8px; background: #C2410C; color: #FFFFFF; font-family: ${FAM.text}; font-size: 10px; line-height: 10px; font-weight: 700; z-index: 5">${n}</span></div>` : (style ? `<div style="${style}">${html}</div>` : html);

// ---------- components ----------
export function button(ctx, label, o = {}) { // variant: primary | secondary | tertiary | destructive | paper(dom); trailing: a start-aligned tertiary at a row's end
  const v = o.variant ?? 'primary', h = o.size === 'M' ? 48 : 56;
  const ic = o.icon && !ctx.ax ? icon(o.icon, 20, 2.4) : '';
  const radius = ctx.ax ? 24 : 999;
  if (v === 'tertiary') return `<button${o.attrs ?? ''} style="display: flex; align-items: center; justify-content: ${o.start ? 'flex-start' : 'center'}; gap: 8px; min-height: 48px; min-width: 48px; ${o.start ? `align-self: flex-start; ${o.trailing ? 'margin-right: -8px; flex: none;' : 'margin-left: -8px;'}` : 'width: 100%;'} box-sizing: border-box; padding: 8px; border: 0; background: transparent; color: ${o.color ?? ctx.c('button.tertiary.text')}; cursor: pointer; text-align: ${o.start ? 'left' : 'center'}; ${ty(ctx, 'headline', { w: 700 })}">${ic}<span style="overflow-wrap: anywhere; text-decoration: underline; text-underline-offset: 4px">${esc(label)}</span></button>`;
  let bg, fg, border = '0';
  if (v === 'primary') { bg = ctx.c('button.primary.bg'); fg = ctx.c('button.primary.text'); }
  else if (v === 'secondary') { bg = ctx.c('button.secondary.bg'); fg = ctx.c('button.secondary.text'); border = `2px solid ${ctx.c('button.secondary.border')}`; }
  else if (v === 'destructive') { bg = ctx.c('button.destructive.bg'); fg = ctx.c('button.destructive.text'); }
  else if (v === 'paper') { bg = ctx.cat(o.dom, 'onFill'); fg = ctx.cat(o.dom, 'fill'); }
  if (o.disabled) { bg = ctx.c('button.disabled.bg'); fg = ctx.c('button.disabled.text'); border = `2px dashed ${ctx.c('border.strong')}`; }
  const spin = o.loading ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" style="flex: none"><path d="M12 3.5a8.500 8.500 0 1 1-8.500 8.500"/></svg>` : '';
  return `<button${o.attrs ?? ''}${o.disabled ? ' disabled' : ''}${o.loading ? ' aria-busy="true"' : ''} style="position: relative; display: flex; align-items: center; justify-content: center; gap: 8px; min-height: ${h}px; min-width: 48px; box-sizing: border-box; ${o.flex ? 'flex: 1;' : 'width: 100%;'} padding: ${ctx.ax ? 12 : 8}px 24px; border-radius: ${radius}px; text-align: center; cursor: pointer; border: ${border}; background: ${bg}; color: ${fg}; ${ty(ctx, 'headline')}">${spin}${ic}<span style="overflow-wrap: anywhere; min-width: 0">${esc(label)}</span></button>`;
}
export function statusTag(ctx, text, o = {}) { // outline (default) | strong | positive
  const fg = o.color ?? ctx.c('text.primary');
  const st = o.kind === 'strong' ? `background: ${fg}; color: ${o.on ?? ctx.c('bg')}; border: 2px solid ${fg};` : `border: 2px solid ${fg}; color: ${fg};`;
  return `<span style="align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 8px; ${st} ${ty(ctx, 'caption', { w: 700 })}">${o.icon ? icon(o.icon, px(ctx, 14, true), 2.4) : ''}${esc(text)}</span>`;
}
const line = (ctx, tok, html, o = {}) => `<p style="margin: 0; ${o.icon ? 'display: flex; align-items: flex-start; gap: 8px;' : ''} ${ty(ctx, tok, o)} overflow-wrap: anywhere; min-width: 0; ${o.color ? `color: ${o.color};` : ''}${o.style ?? ''}">${o.icon ? `<span aria-hidden="true" style="display: flex; align-items: center; flex: none; height: ${px(ctx, tokens.type.scale[tok].line)}px">${icon(o.icon, px(ctx, 20, true))}</span><span style="min-width: 0; overflow-wrap: anywhere">${html}</span>` : html}</p>`;
export { line };
// Result cells: correct = filled with a tick, incorrect = outline with a cross, current = ring with a dot, upcoming = a bar.
export function cells(ctx, marks, ink, ground) { // marks: array of 'c' | 'i' | 'now' | 'up'
  const s = px(ctx, 24, true);
  return `<div aria-hidden="true" style="display: flex; flex-wrap: wrap; gap: 4px">${marks.map((m) => m === 'c' ? `<span style="display: flex; align-items: center; justify-content: center; width: ${s}px; height: ${s}px; box-sizing: border-box; border-radius: 8px; background: ${ink}; color: ${ground}">${icon('check', s * 0.6, 3)}</span>`
    : m === 'i' ? `<span style="display: flex; align-items: center; justify-content: center; width: ${s}px; height: ${s}px; box-sizing: border-box; border-radius: 8px; border: 2px solid ${ink}; color: ${ink}">${icon('x', s * 0.6, 3)}</span>`
    : m === 'now' ? `<span style="display: flex; align-items: center; justify-content: center; width: ${s}px; height: ${s}px; box-sizing: border-box; border-radius: 8px; border: 3px solid ${ink}"><span style="width: ${s / 3}px; height: ${s / 3}px; border-radius: 999px; background: ${ink}"></span></span>`
    : `<span style="display: flex; align-items: flex-end; width: ${s}px; height: ${s}px"><span style="width: 100%; height: 4px; border-radius: 999px; background: ${ink}"></span></span>`).join('')}</div>`;
}
// DailyCard (DS-03 10.1). state: available | progress | completed | unlock | error. o: dom, doms, title, n, an (annotation numbers [text, primary, tertiary])
export function dailyCard(ctx, state, o = {}) {
  const dom = o.dom ?? 'science', doms = o.doms ?? DAILY, n = doms.length;
  const fill = ctx.cat(dom, 'fill'), on = ctx.cat(dom, 'onFill'), an = o.an ?? [];
  const hcEdge = ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : 'border: 0;';
  const btn = (label, ic) => button(ctx, label, { variant: 'paper', dom, icon: ic });
  const ter = (label) => button(ctx, label, { variant: 'tertiary', start: true, color: on });
  const art = (pose = 'idle', size = 81) => `<div aria-hidden="true" style="display: flex; flex-direction: column; align-items: center; width: 112px; flex: none">${mascot(size, on, fill, pose)}<div style="display: flex; margin-top: -34px">${fan(ctx, doms, 112, on)}</div></div>`;
  let text, actions, artHtml = art();
  if (state === 'available') {
    text = [line(ctx, 'callout', esc(o.subject ?? 'Science and 4 more subjects'), { w: 600, icon: CAT_ICON[dom] }), `<h2 style="margin: 0; ${ty(ctx, 'title1')} overflow-wrap: anywhere">${esc(o.title ?? 'Today’s quiz')}</h2>`, line(ctx, 'callout', esc(o.meta ?? `${n} questions · about 2 minutes`))];
    actions = ann(ctx, an[1], btn(o.cta ?? 'Play today’s quiz', 'play'));
  } else if (state === 'progress') {
    const done = o.done ?? ['c', 'i'];
    text = [statusTag(ctx, 'In progress', { color: on }), `<h2 style="margin: 0; ${ty(ctx, 'title1')} overflow-wrap: anywhere">Question ${done.length + 1} of ${n}</h2>`, line(ctx, 'callout', esc(o.subject ?? 'Open until midnight. Your answers are saved.')), cells(ctx, [...done, 'now', ...Array(n - done.length - 1).fill('up')], on, fill), line(ctx, 'callout', `${done.length} of ${n} answered`, { w: 600, tnum: true })];
    actions = ann(ctx, an[1], btn(o.cta ?? 'Continue quiz', 'play')); artHtml = '';
  } else if (state === 'completed') {
    const marks = o.marks ?? ['c', 'c', 'i', 'c', 'c', 'c', 'i', 'c'], right = marks.filter((m) => m === 'c').length;
    text = [`<h2 style="margin: 0; ${ty(ctx, 'display', { tnum: true })} overflow-wrap: anywhere">${right} of ${n} correct</h2>`, line(ctx, 'callout', 'Done for today', { w: 600 }), cells(ctx, marks, on, fill), line(ctx, 'callout', esc(o.streak ?? '13 days in a row'), { icon: 'flame' }), line(ctx, 'callout', esc(o.rank ?? 'Better than 72% of players today'), { icon: o.rankIcon ?? 'trophy' }), ...(o.sync ? [line(ctx, 'footnote', esc(o.sync), { icon: o.syncIcon ?? 'cloudUp' })] : []), ...(o.extra ?? [])];
    actions = `<div style="display: flex; flex-direction: column; gap: 8px">${ann(ctx, an[1], btn('Share result', 'share'))}${ann(ctx, an[2], ter('Review answers'))}</div>`; artHtml = '';
  } else if (state === 'unlock') {
    text = [line(ctx, 'callout', 'Next quiz in', { w: 600 }), `<h2 style="margin: 0; ${ty(ctx, 'title1', { tnum: true })} overflow-wrap: anywhere">${o.countdown ?? '7&nbsp;hr, 42&nbsp;min'}</h2>`, line(ctx, 'callout', `Today: <b style="font-variant-numeric: tabular-nums">${o.score ?? '6 of 8 correct'}</b> · ${esc(o.streak ?? '13 days in a row')}`)];
    actions = ann(ctx, an[1], ter('See today’s result')); artHtml = `<div aria-hidden="true" style="display: flex; flex: none">${mascot(56, on, fill, 'sleeping')}</div>`;
  } else if (state === 'error') {
    text = [`<h2 style="margin: 0; ${ty(ctx, 'title1')} overflow-wrap: anywhere">Today’s quiz</h2>`, line(ctx, 'callout', esc(o.message ?? 'We couldn’t load today’s quiz. Check your connection and try again.'))];
    actions = ann(ctx, an[1], button(ctx, o.busy ? 'Trying again' : 'Try again', { variant: 'paper', dom, icon: 'reload', loading: o.busy })); artHtml = `<div aria-hidden="true" style="display: flex; flex: none">${mascot(64, on, fill, 'sad')}</div>`;
  }
  const textCol = ann(ctx, an[0], `<div style="display: flex; flex-direction: column; gap: 4px; min-width: 0">${text.join('')}</div>`, 'flex: 1; min-width: 0');
  const radius = state === 'unlock' ? '21px 17px 23px 15px' : '28px 22px 30px 20px';
  // Largest text: the action sits directly under the title, the art closes the card (DS-03 10.1).
  const inner = ctx.ax ? `<div style="display: flex; flex-direction: column; gap: 4px; min-width: 0">${text.slice(0, 2).join('')}</div>${actions}<div style="display: flex; flex-direction: column; gap: 4px; min-width: 0">${text.slice(2).join('')}</div>${artHtml ? `<div aria-hidden="true" style="align-self: center">${mascot(96, on, fill, state === 'unlock' ? 'sleeping' : state === 'error' ? 'sad' : 'idle')}</div>` : ''}`
    : `<div style="display: flex; align-items: flex-start; gap: 12px">${textCol}${artHtml}</div>${actions}`;
  return `<section aria-label="${esc(o.aria ?? 'Today’s quiz')}" style="display: flex; flex-direction: column; gap: 16px; box-sizing: border-box; padding: ${state === 'unlock' ? 16 : 24}px; border-radius: ${radius}; ${hcEdge} background: ${fill}; color: ${on}">${inner}</section>`;
}
// A plain Today module: leading art, title, meta, optional trailing action. Used for Daily 5, the goal ring, Continue and "Your turn".
export function moduleCard(ctx, o) {
  const edge = ctx.hc ? `border: 2px solid ${ctx.c('border')};` : 'border: 0;';
  const lead = o.lead ? `<span aria-hidden="true" style="display: flex; justify-content: center; align-items: center; width: 56px; flex: none">${o.lead}</span>` : '';
  const body = `<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px">${o.tag ? `<span style="display: flex; margin-bottom: 2px">${statusTag(ctx, o.tag)}</span>` : ''}<span style="${ty(ctx, 'headline')} color: ${ctx.c('card.title')}; overflow-wrap: anywhere">${esc(o.title)}</span><span style="${ty(ctx, 'callout', { tnum: true })} color: ${ctx.c('card.meta')}; overflow-wrap: anywhere">${o.meta}</span></span>`;
  const disc = `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; box-sizing: border-box; border-radius: 20px; background: ${ctx.c('button.secondary.bg')}; border: 2px solid ${ctx.c('button.secondary.border')}; color: ${ctx.c('button.secondary.text')}">${icon('play', 18, 2.4)}</span>`;
  const trail = o.play ? disc : o.chevron ? `<span aria-hidden="true" style="color: ${ctx.c('text.secondary')}; display: flex">${icon('chevron', 20)}</span>` : '';
  return `<button ${o.aria ? `aria-label="${esc(o.aria)}"` : ''} style="display: flex; align-items: center; gap: ${ctx.ax ? 12 : 16}px; width: 100%; min-height: 72px; box-sizing: border-box; padding: 12px 16px; ${edge} border-radius: ${o.radius ?? '21px 17px 23px 15px'}; background: ${ctx.c('card.bg')}; color: ${ctx.c('card.title')}; text-align: left; cursor: pointer; font: inherit">${ctx.ax ? '' : lead}${body}${trail}</button>`;
}
export function goalRing(ctx, done, goal) {
  const r = 15, C = 2 * Math.PI * r, f = Math.min(1, done / goal), met = done >= goal;
  return `<svg width="44" height="44" viewBox="0 0 40 40"><circle cx="20" cy="20" r="${r}" fill="none" stroke="${ctx.c('goalring.track')}" stroke-width="5"/>${ctx.hc ? `<circle cx="20" cy="20" r="18" fill="none" stroke="${ctx.c('border.strong')}" stroke-width="1"/>` : ''}${f > 0 ? `<circle cx="20" cy="20" r="${r}" fill="none" stroke="${ctx.c('goalring.progress')}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 20 20)"/>` : ''}${met ? `<path d="M14.5 20.500l3.800 3.800 7.200-7.800" fill="none" stroke="${ctx.c('text.primary')}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : `<text x="20" y="24" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="${ctx.c('text.primary')}">${done}</text>`}</svg>`;
}
export const miniFan = (ctx, doms) => `<span style="display: flex; flex-direction: column; align-items: center">${fan(ctx, doms, 52, ctx.c('card.bg'))}</span>`;
export function offlineBanner(ctx, text = 'You’re offline. Today’s quizzes are on this phone.') {
  return `<div role="status" style="flex: none; display: flex; align-items: center; gap: 8px; padding: 8px 16px; background: ${ctx.c('banner.offline.bg')}; color: ${ctx.c('banner.offline.text')}; ${ty(ctx, 'footnote', { w: 600 })}">${icon('offline', px(ctx, 18, true))}<span>${esc(ctx.ax ? 'Offline' : text)}</span></div>`;
}
export const skeleton = (ctx, h, r = 16, w = '100%') => `<div aria-hidden="true" style="height: ${h}px; width: ${w}; border-radius: ${r}px; background: ${ctx.c('skeleton.bg')}"></div>`;
export function toast(ctx, text, o = {}) {
  return `<div role="${o.error ? 'alert' : 'status'}" style="display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 16px; background: ${ctx.c('toast.bg')}; color: ${ctx.c('toast.text')}; ${ty(ctx, 'callout', { w: 600 })}">${o.icon ? icon(o.icon, 20) : ''}<span style="flex: 1; min-width: 0; overflow-wrap: anywhere">${esc(text)}</span>${o.action ? `<button style="min-height: 48px; min-width: 48px; padding: 0 8px; border: 0; background: transparent; color: inherit; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; ${ty(ctx, 'callout', { w: 700 })}">${esc(o.action)}</button>` : ''}</div>`;
}
export function errorState(ctx, o) {
  return `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center; padding: 24px 8px">${mascot(ctx.ax ? 64 : 96, ctx.c('text.primary'), ctx.c('bg'), o.pose ?? 'sad')}${ann(ctx, o.an?.[0], `<h1 style="margin: 0; ${ty(ctx, 'title2')} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere">${esc(o.title)}</h1>`)}${ann(ctx, o.an?.[1], `<p style="margin: 0; ${ty(ctx, 'body')} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(o.body)}</p>`)}</div>`;
}

// ---------- native Android parts (Material; Roboto; platform sizes) ----------
export function appBar(ctx, title, o = {}) {
  const fg = ctx.c('text.primary');
  const lead = o.back ? `<button aria-label="${o.backLabel ?? 'Back'}" style="display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; color: ${fg}; cursor: pointer">${icon(o.back === 'x' ? 'x' : 'back', 24)}</button>` : '';
  return `<header style="flex: none; display: flex; align-items: center; gap: 4px; min-height: 64px; padding: 0 8px 0 ${o.back ? 4 : 16}px; color: ${fg}">${lead}<div style="flex: 1; min-width: 0; display: flex; flex-direction: column">${ann(ctx, o.an, `<h1 style="margin: 0; ${ty(ctx, 'title2', { native: true, chrome: true, w: 500 })}">${esc(title)}</h1>`)}${o.sub ? `<p style="margin: 0; ${ty(ctx, 'footnote', { native: true, chrome: true })} color: ${ctx.c('text.secondary')}">${esc(o.sub)}</p>` : ''}</div>${o.trail ?? ''}</header>`;
}
export function streakChip(ctx, n, o = {}) { // StreakFlame inline (DS-03 12.1): lit = solid flame, otherwise outline
  const lit = o.lit !== false;
  return `<button aria-label="${esc(o.aria ?? `Streak: ${n} day${n === 1 ? '' : 's'}. ${lit ? 'Played today.' : 'Not played yet today.'}`)}" style="display: flex; align-items: center; height: 48px; padding: 0 4px; border: 0; background: transparent; cursor: pointer"><span style="display: flex; align-items: center; gap: 6px; min-height: 32px; box-sizing: border-box; padding: 0 12px 0 8px; border: 1px solid ${ctx.c('border.strong')}; border-radius: 8px; color: ${ctx.c('text.primary')}; ${ty(ctx, 'footnote', { native: true, chrome: true, w: 500, tnum: true })}"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.400 2.500c.6 3.200 2.300 4.600 3.800 6.400 1.400 1.700 2.300 3.500 2.300 5.600a6.500 6.500 0 0 1-13 0c0-1.900.8-3.600 2-4.900.2 1.500.8 2.500 1.800 3 .1-3.600 1-7.200 3.100-10.100z" fill="${lit ? ctx.c('streak') : 'none'}" stroke="${lit ? 'none' : ctx.c('text.secondary')}" stroke-width="1.8"/></svg>${n}</span></button>`;
}
export const avatarBtn = (ctx, initials = 'QF') => `<button aria-label="Profile" style="display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; padding: 0; border: 0; background: transparent; cursor: pointer"><span style="display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; box-sizing: border-box; border-radius: 18px; background: ${ctx.c('surface.sunken')}; border: 2px solid ${ctx.c('border.strong')}; color: ${ctx.c('text.primary')}; font-family: ${FAM.display}; font-size: 13px; font-weight: 700">${initials}</span></button>`;
export function tabBar(ctx, active = 'Today') {
  const tabs = [['Today', 'calendar'], ['Explore', 'search'], ['Compete', 'trophy'], ['Profile', 'user']];
  return `<nav aria-label="Tabs" style="flex: none; display: flex; box-sizing: border-box; padding: 12px 8px 12px; background: ${ctx.c('surface')}; ${ctx.hc ? `border-top: 2px solid ${ctx.c('border')};` : ''} ${ty(ctx, 'caption', { native: true, chrome: true })}">${tabs.map(([t, ic]) => `<a href="#" ${t === active ? 'aria-current="page"' : ''} style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; color: ${t === active ? ctx.c('text.primary') : ctx.c('text.secondary')}; font-weight: ${t === active ? 700 : 500}; text-decoration: none"><span style="display: flex; align-items: center; justify-content: center; width: 64px; height: 32px; border-radius: 16px; ${t === active ? `background: ${ctx.c('surface.sunken')}; ${ctx.hc ? `outline: 2px solid ${ctx.c('text.primary')};` : ''}` : ''}">${icon(ic, 24, t === active ? 2.2 : 1.9)}</span>${t}</a>`).join('')}</nav>`;
}
export function alertDialog(ctx, o) { // Material alert (DS-03 16.8): system type, platform sizes, text scales uncapped
  const b = (l, destructive) => `<button style="min-height: 48px; min-width: 48px; padding: 8px 12px; border: 0; background: transparent; color: ${destructive ? ctx.c('error') : ctx.c('text.primary')}; cursor: pointer; ${ty(ctx, 'footnote', { native: true, w: 500 })} font-size: ${ctx.ax ? 28 : 14}px; line-height: ${ctx.ax ? 36 : 20}px">${esc(l)}</button>`;
  return `<div data-layer style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(0,0,0,0.5); z-index: 10"><div role="alertdialog" aria-label="${esc(o.title)}" style="width: 100%; max-width: 340px; box-sizing: border-box; padding: 24px 24px 12px; border-radius: 28px; background: ${ctx.c('surface.raised')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''} color: ${ctx.c('text.primary')}; display: flex; flex-direction: column; gap: 16px"><h2 style="margin: 0; font-family: ${FAM.native}; font-size: ${ctx.ax ? 40 : 24}px; line-height: ${ctx.ax ? 48 : 32}px; font-weight: 400; overflow-wrap: anywhere">${esc(o.title)}</h2><p style="margin: 0; font-family: ${FAM.native}; font-size: ${ctx.ax ? 28 : 14}px; line-height: ${ctx.ax ? 38 : 20}px; color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(o.body)}</p><div style="display: flex; ${ctx.ax ? 'flex-direction: column; align-items: flex-end;' : 'justify-content: flex-end;'} gap: 8px">${o.buttons.map(([l, d]) => b(l, d)).join('')}</div></div></div>`;
}
export function sheet(ctx, title, body, o = {}) { // Material bottom sheet (DS-03 16.3): the drag handle is a button; maxHeight: a CSS length
  return `<div data-layer style="position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; background: rgba(0,0,0,0.5); z-index: 10"><div role="dialog" aria-label="${esc(title)}" style="display: flex; flex-direction: column; gap: 12px; ${o.maxHeight ? `max-height: ${o.maxHeight}; box-sizing: border-box; ` : ''}padding: 0 16px 24px; border-radius: 28px 28px 0 0; background: ${ctx.c('surface.raised')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''} color: ${ctx.c('text.primary')}"><button aria-label="Drag handle" style="align-self: center; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; cursor: pointer"><span style="width: 32px; height: 4px; border-radius: 2px; background: ${ctx.c('border.strong')}"></span></button>${body}</div></div>`;
}

// ---------- session parts (DS-03 boards 8, 9, 14) ----------
// marks: array of 'c' | 'i' | 'now' | 'up'. timer: { secs, state: running | warning | paused | up, ext } or null for Untimed.
// The session score from the progress marks (spec §10.5): each question's base and speed bonus (sample values on QUIZ) and the combo.
// Every frame scores as Standard: the Untimed setting keeps the speed bonus (D13).
function score(marks) {
  let run = 0;
  return marks.reduce((sum, m, i) => { run = m === 'c' ? run + 1 : m === 'i' ? 0 : run; return m === 'c' ? sum + QUIZ[i].base + Math.min(10 * (run - 1), 50) + QUIZ[i].speed : sum; }, 0);
}
export const leaveButton = (ctx) => `<button aria-label="Leave quiz" style="display: flex; align-items: center; justify-content: center; width: ${px(ctx, 48, true)}px; height: ${px(ctx, 48, true)}px; border: 0; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer">${icon('x', px(ctx, 24, true))}</button>`;
export function sessionHeader(ctx, o) {
  const dom = o.dom ?? 'science', fg = ctx.c('text.primary');
  const seg = (m) => m === 'c' ? `<span style="flex: 1; display: flex; align-items: center; justify-content: center; height: ${px(ctx, 16, true)}px; box-sizing: border-box; border-radius: 8px; background: ${ctx.c('progress.correct.bg')}; color: ${ctx.c('progress.correct.mark')}">${icon('check', px(ctx, 10, true), 4)}</span>`
    : m === 'i' ? `<span style="flex: 1; display: flex; align-items: center; justify-content: center; height: ${px(ctx, 16, true)}px; box-sizing: border-box; border-radius: 8px; border: 2px solid ${ctx.c('progress.incorrect.border')}; color: ${ctx.c('progress.incorrect.mark')}">${icon('x', px(ctx, 9, true), 4)}</span>`
    : m === 'now' ? `<span style="flex: 1; height: ${px(ctx, 16, true)}px; box-sizing: border-box; border-radius: 8px; background: ${ctx.c('progress.current.bg', dom)}; border: 2px solid ${ctx.c('progress.current.border')}"></span>`
    : `<span style="flex: 1; height: ${px(ctx, 16, true)}px; box-sizing: border-box; border-radius: 8px; border: 2px solid ${ctx.c('progress.upcoming.border')}"></span>`;
  const n = o.marks.length, at = o.marks.indexOf('now') + 1 || o.marks.filter((m) => m !== 'up').length, nc = o.marks.filter((m) => m === 'c').length, ni = o.marks.filter((m) => m === 'i').length;
  const segs = ann(ctx, o.an?.[1], `<div role="img" aria-label="Question ${at} of ${n}. ${nc} correct, ${ni} incorrect." style="display: flex; gap: 4px">${o.marks.map(seg).join('')}</div>`, 'flex: 1; min-width: 0');
  const leave = ann(ctx, o.an?.[0], leaveButton(ctx));
  const timer = ctx.ax && !o.standard ? null : o.timer, points = score(o.marks); // accessibility text sizes default to the Untimed setting (ADR 0115)
  const ring = timer ? ann(ctx, o.an?.[2], timerRing(ctx, timer)) : '';
  const pts = ann(ctx, o.an?.[3], `<span aria-label="${points} points" style="display: flex; align-items: center; gap: 4px; color: ${fg}; ${ty(ctx, 'callout', { w: 700, tnum: true })}"><svg width="${px(ctx, 16, true)}" height="${px(ctx, 16, true)}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC.star}" fill="currentColor"/></svg>${points.toLocaleString('en-US')}</span>`);
  const bar = timer ? timerBar(ctx, timer) : '';
  // Largest text: two rows (DS-03 9.4): Leave quiz, ring and points; then the segments full width.
  const rows = ctx.ax ? `<div style="display: flex; align-items: center; gap: 8px; padding: 8px 16px 0 4px">${leave}<span style="flex: 1"></span>${ring}${pts}</div><div style="display: flex; padding: 8px 16px">${segs}</div>` : `<div style="display: flex; align-items: center; gap: 8px; padding: 8px 16px 8px 4px">${leave}${segs}${ring}${pts}</div>`;
  return `<header style="flex: none; display: flex; flex-direction: column">${rows}${bar}</header>`;
}
function timerRing(ctx, t) {
  const size = px(ctx, 40, true), r = 16, C = 2 * Math.PI * r, f = Math.max(0, Math.min(1, t.frac ?? 0.6));
  const warn = t.state === 'warning' || t.state === 'up', col = warn ? ctx.c('timer.warning') : t.state === 'paused' ? ctx.c('timer.paused') : ctx.c('timer.running');
  const label = t.state === 'paused' ? `Paused, ${t.secs} seconds left` : t.state === 'up' ? 'Time’s up' : `${t.secs} second${t.secs === 1 ? '' : 's'} left`;
  const inner = t.state === 'paused' ? `<path d="M17 14v12M23 14v12" stroke="${ctx.c('text.primary')}" stroke-width="3" stroke-linecap="round"/>` : `${warn ? `<circle cx="20" cy="20" r="11" fill="${ctx.c('warning.fill')}"/>` : ''}<text x="20" y="24.500" text-anchor="middle" font-family="Inter, sans-serif" font-size="12" font-weight="700" fill="${warn ? ctx.c('warning.onFill') : ctx.c('text.primary')}" style="font-variant-numeric: tabular-nums">${t.state === 'up' ? 0 : t.secs}</text>`;
  return `<span role="timer" aria-label="Timer, ${label}${t.ext ? `. Extended time, ${t.ext} times as long` : ''}" style="display: flex; flex-direction: column; align-items: center; flex: none"><svg width="${size}" height="${size}" viewBox="0 0 40 40"><circle cx="20" cy="20" r="${r}" fill="none" stroke="${ctx.c('timer.track')}" stroke-width="4"/>${ctx.hc ? `<circle cx="20" cy="20" r="19" fill="none" stroke="${ctx.c('border.strong')}" stroke-width="1"/>` : ''}${t.state !== 'up' ? `<circle cx="20" cy="20" r="${r}" fill="none" stroke="${col}" stroke-width="${warn ? 6 : 4}" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 20 20)"/>` : ''}${inner}</svg>${t.ext ? `<span style="${ty(ctx, 'caption', { w: 700, chrome: true })} color: ${ctx.c('text.primary')}">×${t.ext}</span>` : ''}</span>`;
}
function timerBar(ctx, t) {
  const warn = t.state === 'warning' || t.state === 'up', col = warn ? ctx.c('timer.warning') : t.state === 'paused' ? ctx.c('timer.paused') : ctx.c('timer.running');
  const f = t.state === 'up' ? 0 : (t.frac ?? 0.6);
  return `<div aria-hidden="true" style="height: ${warn ? 8 : 6}px; background: ${ctx.c('timer.track')}; ${ctx.hc ? `border-top: 2px solid ${ctx.c('border.strong')}; border-bottom: 2px solid ${ctx.c('border.strong')};` : ''}"><div style="width: ${(f * 100).toFixed(0)}%; height: 100%; background: ${col}"></div></div>`;
}
// QuestionView (DS-03 8.3): the category paper, counter and label, the question as a heading; long text steps to title3.
export function questionCard(ctx, o) {
  const dom = o.dom, fill = ctx.cat(dom, 'fill'), on = ctx.cat(dom, 'onFill');
  const tok = o.text.length > 90 ? 'title3' : 'title2';
  return ann(ctx, o.an, `<div style="box-sizing: border-box; padding: 24px; border-radius: 28px 22px 30px 20px; background: ${fill}; color: ${on}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''} display: flex; flex-direction: column; gap: 12px"><p style="margin: 0; display: flex; align-items: center; gap: 8px; ${ty(ctx, 'footnote', { w: 600 })}">${icon(CAT_ICON[dom], px(ctx, 16, true))}<span>Question ${o.at} of ${o.n} · ${tokens.category[dom].label}</span></p><h2 style="margin: 0; ${ty(ctx, tok)} overflow-wrap: anywhere">${esc(o.text)}</h2>${o.media ?? ''}</div>`);
}
// AnswerButton (DS-03 8.1). state: idle | pressed | selected | locked | correct | incorrect | revealed | disabled. No letters on phones (decision 10).
export function answerButton(ctx, label, state = 'idle', o = {}) {
  const S = {
    idle: [ctx.c('answer.idle.bg'), ctx.c('answer.idle.text'), ctx.hc ? `2px solid ${ctx.c('border')}` : '0'],
    pressed: [ctx.c('answer.idle.bg'), ctx.c('answer.idle.text'), '0'],
    selected: [ctx.c('answer.selected.bg'), ctx.c('answer.idle.text'), `3px solid ${ctx.c('answer.selected.border')}`],
    locked: [ctx.c('answer.locked.bg'), ctx.c('answer.locked.text'), '0'],
    correct: [ctx.c('answer.correct.bg'), ctx.c('answer.correct.text'), '0'],
    incorrect: [ctx.c('answer.incorrect.bg'), ctx.c('answer.incorrect.text'), '0'],
    revealed: [ctx.c('answer.revealed.bg'), ctx.c('answer.revealed.text'), `3px solid ${ctx.c('answer.revealed.border')}`],
    disabled: [ctx.c('answer.disabled.bg'), ctx.c('answer.disabled.text'), `2px dashed ${ctx.c('border.strong')}`],
  }[state];
  const d = px(ctx, 24, true);
  const mark = state === 'correct' ? `<span style="flex: none; display: flex; align-items: center; justify-content: center; width: ${d}px; height: ${d}px; border-radius: 999px; background: ${S[1]}; color: ${S[0]}">${icon('check', d * 0.62, 3.2)}</span>`
    : state === 'incorrect' ? `<span style="flex: none; display: flex; align-items: center; justify-content: center; width: ${d}px; height: ${d}px; border-radius: 999px; background: ${S[1]}; color: ${S[0]}">${icon('x', d * 0.62, 3.2)}</span>`
    : state === 'revealed' ? `<span style="flex: none; display: flex; align-items: center; justify-content: center; width: ${d}px; height: ${d}px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${ctx.c('answer.revealed.mark')}; color: ${ctx.c('answer.revealed.mark')}">${icon('check', d * 0.58, 3.2)}</span>`
    : state === 'locked' || state === 'selected' ? `<span style="flex: none; display: flex; align-items: center; justify-content: center; width: ${d}px; height: ${d}px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${state === 'locked' ? S[1] : ctx.c('answer.selected.mark')}"><span style="width: ${d * 0.45}px; height: ${d * 0.45}px; border-radius: 999px; background: ${state === 'locked' ? S[1] : ctx.c('answer.selected.mark')}"></span></span>`
    : `<span style="flex: none; width: ${d}px; height: ${d}px; border-radius: 999px; box-sizing: border-box; border: 2px solid ${ctx.c('answer.idle.mark')}"></span>`;
  const sr = { correct: 'Correct', incorrect: 'Incorrect', revealed: 'Correct answer', locked: 'Selected', selected: 'Selected' }[state];
  const veil = state === 'pressed' ? `<span aria-hidden="true" style="position: absolute; inset: 0; border-radius: 16px; background: ${ctx.c('text.primary')}; opacity: 0.12"></span>` : '';
  const sub = o.sub ? `<span style="display: block; ${ty(ctx, 'footnote', { w: 600 })}">${esc(o.sub)}</span>` : '';
  return `<button role="radio" aria-checked="${['locked', 'selected', 'correct', 'incorrect'].includes(state)}" ${['idle', 'pressed', 'selected'].includes(state) ? '' : 'aria-disabled="true" '}${sr ? `aria-description="${sr}" ` : ''}style="position: relative; display: flex; align-items: center; gap: 12px; width: 100%; min-height: ${o.minH ?? 88}px; box-sizing: border-box; padding: 12px 16px 12px 20px; border-radius: 16px; border: ${S[2]}; background: ${S[0]}; color: ${S[1]}; text-align: left; cursor: pointer; ${state === 'pressed' && !o.rm ? 'transform: scale(0.98);' : ''}">${veil}<span style="flex: 1; min-width: 0; ${ty(ctx, 'headline')} overflow-wrap: anywhere">${sub}${esc(label)}</span>${mark}</button>`;
}
export const answers = (ctx, list, o = {}) => ann(ctx, o.an, `<div role="radiogroup" aria-label="Answers" style="display: flex; flex-direction: column; gap: 12px">${list.map(([l, s, sub]) => answerButton(ctx, l, s, { minH: o.minH, sub })).join('')}</div>`, ctx.ax ? '' : 'margin-top: auto');
// The source is one link, a 48 dp row of its own, so it clears "Read more" above and "Report a problem" below by the 8 dp gap (A11Y-07).
const sourceLink = (ctx, name) => `<a data-src href="#" aria-label="Source: ${esc(name)}" style="display: flex; align-items: center; gap: 8px; min-height: 48px; text-decoration: none; ${ty(ctx, 'footnote')} color: ${ctx.c('text.secondary')}">${icon('link', px(ctx, 16, true))}<span style="min-width: 0; overflow-wrap: anywhere">Source: <span style="color: ${ctx.c('text.primary')}; font-weight: 600; text-decoration: underline; text-underline-offset: 4px">${esc(name)}</span></span></a>`;
// ExplanationPanel (DS-03 14.1): verdict, explanation, sources and Report a problem always on screen in `explaining`.
export function explanation(ctx, o) {
  const ok = o.verdict === 'correct', col = ok ? ctx.c('success') : o.verdict === 'timeout' ? ctx.c('text.primary') : ctx.c('error');
  const head = `<p style="margin: 0; display: flex; align-items: center; gap: 8px; color: ${col}; ${ty(ctx, 'headline', { w: 700 })}">${icon(ok ? 'check' : o.verdict === 'timeout' ? 'clock' : 'x', px(ctx, 20, true), 3)}<span>${esc(o.head)}</span></p>`;
  const body = `<p style="margin: 0; ${ty(ctx, 'body')} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere; ${o.collapsed && !ctx.ax ? 'display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;' : ''}">${esc(o.body)}</p>`;
  const more = o.collapsed && !ctx.ax ? button(ctx, 'Read more', { variant: 'tertiary', start: true }) : '';
  const src = sourceLink(ctx, o.source);
  return ann(ctx, o.an, `<section aria-label="Explanation" style="display: flex; flex-direction: column; gap: 8px; padding: 16px; border-radius: 16px; background: ${ctx.c('surface.raised')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border')};` : ''}">${head}${o.answerLine ? `<p style="margin: 0; ${ty(ctx, 'headline')} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere">${esc(o.answerLine)}</p>` : ''}${body}${more}${src}${button(ctx, 'Report a problem', { variant: 'tertiary', start: true, icon: 'flag' })}</section>`);
}
// OrderingRow (new in DS-04, design standards 5). state: idle | pressed | picked | selected | target | focus | locked | correct | incorrect | revealed | disabled
export function orderingRow(ctx, label, pos, state = 'idle', o = {}) {
  const base = [ctx.c('answer.idle.bg'), ctx.c('answer.idle.text'), ctx.hc ? `2px solid ${ctx.c('border')}` : '0'];
  const S = { idle: base, pressed: base, focus: base,
    picked: [ctx.c('answer.selected.bg'), ctx.c('answer.idle.text'), `3px solid ${ctx.c('answer.selected.border')}`],
    selected: [ctx.c('answer.selected.bg'), ctx.c('answer.idle.text'), `3px solid ${ctx.c('answer.selected.border')}`],
    target: ['transparent', ctx.c('text.secondary'), `2px dashed ${ctx.c('border.strong')}`],
    locked: [ctx.c('answer.locked.bg'), ctx.c('answer.locked.text'), '0'],
    correct: [ctx.c('answer.correct.bg'), ctx.c('answer.correct.text'), '0'],
    incorrect: [ctx.c('answer.incorrect.bg'), ctx.c('answer.incorrect.text'), '0'],
    revealed: [ctx.c('answer.revealed.bg'), ctx.c('answer.revealed.text'), `3px solid ${ctx.c('answer.revealed.border')}`],
    disabled: [ctx.c('answer.disabled.bg'), ctx.c('answer.disabled.text'), `2px dashed ${ctx.c('border.strong')}`] }[state];
  const under = ctx.ax && ['correct', 'incorrect', 'revealed'].includes(state); // largest text: the mark sits under the number and the text keeps the width
  const d = px(ctx, 28, true), movable = ['idle', 'pressed', 'picked', 'selected', 'focus'].includes(state);
  const num = `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: ${d}px; height: ${d}px; box-sizing: border-box; border-radius: 8px; border: 2px solid currentColor; ${ty(ctx, 'footnote', { w: 700, tnum: true, chrome: true })}">${pos}</span>`;
  const trail = state === 'correct' ? icon('check', px(ctx, 22, true), 3) : state === 'incorrect' ? icon('x', px(ctx, 22, true), 3) : state === 'revealed' ? `<span style="color: ${ctx.c('answer.revealed.mark')}; display: flex">${icon('check', px(ctx, 22, true), 3)}</span>` : state === 'selected' ? `<span style="${ty(ctx, 'caption', { w: 700 })}">Tap a place</span>` : movable ? `<span style="display: flex; color: ${ctx.c('answer.idle.mark')}">${icon('grip', px(ctx, 24, true), 3)}</span>` : '';
  const veil = state === 'pressed' ? `<span aria-hidden="true" style="position: absolute; inset: 0; border-radius: 16px; background: ${ctx.c('text.primary')}; opacity: 0.12"></span>` : '';
  const lift = state === 'picked' && !o.rm ? `transform: scale(1.02) rotate(-1deg); ${FLOAT[ctx.name].startsWith('none') ? '' : `box-shadow: ${FLOAT[ctx.name]};`}` : '';
  const ring = state === 'focus' ? `outline: 3px solid ${ctx.c('focus.ring')}; outline-offset: 3px;` : '';
  if (state === 'target') return `<div aria-hidden="true" style="display: flex; align-items: center; justify-content: center; min-height: 64px; box-sizing: border-box; border-radius: 16px; border: ${S[2]}; color: ${S[1]}; ${ty(ctx, 'footnote', { w: 600 })}">${esc(label)}</div>`;
  const sr = { correct: 'Correct place', incorrect: `Incorrect place${o.right ? `, belongs at ${o.right}` : ''}`, revealed: 'Correct order', picked: 'Picked up', selected: 'Selected to move' }[state];
  return `<div role="listitem" aria-label="${esc(label)}, ${pos} of ${o.of ?? 4}${sr ? `, ${sr}` : ''}" ${movable ? 'tabindex="0" ' : ''}style="position: relative; display: flex; align-items: center; gap: 12px; min-height: 64px; box-sizing: border-box; padding: 8px 16px 8px 12px; border-radius: 16px; border: ${S[2]}; background: ${S[0]}; color: ${S[1]}; ${lift}${ring}">${veil}${under ? `<span style="flex: none; display: flex; flex-direction: column; align-items: center; gap: 8px">${num}${trail}</span>` : num}<span style="flex: 1; min-width: 0; ${ty(ctx, 'headline')} overflow-wrap: anywhere">${esc(label)}${o.sub ? `<span style="display: block; ${ty(ctx, 'footnote', { w: 600 })}">${esc(o.sub)}</span>` : ''}</span>${under ? '' : trail}</div>`;
}
// Platform text field (ADR 0110): Material outlined, label above, supporting or error text below.
export function textField(ctx, o) {
  const edge = o.error ? ctx.c('error') : o.focus ? ctx.c('text.primary') : ctx.c('border.strong');
  return ann(ctx, o.an, `<label style="display: flex; flex-direction: column; gap: 4px; font-family: ${FAM.native}"><span style="font-size: ${ctx.ax ? 28 : 14}px; line-height: ${ctx.ax ? 36 : 20}px; font-weight: 500; color: ${ctx.c('text.primary')}">${esc(o.label)}</span><span style="display: flex; align-items: center; min-height: 56px; box-sizing: border-box; padding: 8px 16px; border-radius: 4px; border: ${o.focus || o.error ? 2 : 1}px solid ${edge}; background: ${o.disabled ? ctx.c('surface.sunken') : ctx.c('surface.raised')}; color: ${o.value ? ctx.c('text.primary') : ctx.c('text.secondary')}; font-size: ${ctx.ax ? 32 : 16}px; line-height: ${ctx.ax ? 44 : 24}px; overflow-wrap: anywhere">${esc(o.value ?? '')}${o.focus ? `<span aria-hidden="true" style="display: inline-block; width: 2px; height: ${ctx.ax ? 36 : 22}px; margin-left: 1px; background: ${ctx.c('text.primary')}"></span>` : ''}</span>${o.help ? `<span style="font-size: ${ctx.ax ? 24 : 12}px; line-height: ${ctx.ax ? 32 : 16}px; color: ${o.error ? ctx.c('error') : ctx.c('text.secondary')}">${esc(o.help)}</span>` : ''}</label>`);
}
export function keyboard(ctx, o = {}) { // stand-in for the system keyboard; never ships; action: the IME action key's content
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const k = (ch, w = 1) => `<span style="flex: ${w}; display: flex; align-items: center; justify-content: center; height: 42px; border-radius: 6px; background: ${ctx.c('surface.raised')}; color: ${ctx.c('text.primary')}; font-family: ${FAM.native}; font-size: 18px">${ch}</span>`;
  return `<div aria-hidden="true" data-keyboard style="flex: none; display: flex; flex-direction: column; gap: 8px; padding: 8px 4px 12px; background: ${ctx.c('surface.sunken')}">${rows.map((r, i) => `<div style="display: flex; gap: 4px; padding: 0 ${i * 14}px">${[...r].map((c) => k(c)).join('')}</div>`).join('')}<div style="display: flex; gap: 4px; padding: 0 4px">${k('?123', 1.5)}${k('', 5)}${k(o.action ?? 'Done', 1.500)}</div></div>`;
}

// ---------- phone, frame, row, board ----------
// s: { bg, top, body, answers, pinned, bottom (tab bar or keyboard), layer (alert, sheet, overlay), bodyStyle, oneScreen (a largest-text frame cut at 915 dp) }
// answers: the session's answer zone. At the largest text the question screen is one page that scrolls (ADR 0115).
export function phone(ctx, s) {
  const bg = s.bg ?? ctx.c('bg');
  const fold = ctx.ax && !s.oneScreen ? `<div data-fold aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 915px; border-top: 2px dashed #C2410C"><span style="position: absolute; right: 8px; top: -20px; font-family: ${FAM.text}; font-size: 11px; font-weight: 700; color: #C2410C; background: #FFFFFF; padding: 0 4px">915 dp: one screen</span></div>` : '';
  return `<div data-phone style="position: relative; width: 412px; ${ctx.ax && !s.oneScreen ? '' : 'height: 915px;'} min-height: 915px; box-sizing: border-box; display: flex; flex-direction: column; background: ${bg}; color: ${ctx.c('text.primary')}; border-radius: 24px; outline: 1px solid #A9A6B5; overflow: hidden">
<div aria-hidden="true" style="flex: none; height: 24px"></div>
${s.top ?? ''}
<main data-scroll style="flex: 1; display: flex; flex-direction: column; gap: 12px; padding: 8px 16px 16px; min-height: 0; ${s.bodyStyle ?? ''}">${s.body ?? ''}${s.answers ?? ''}</main>
${s.pinned ? `<div data-pinned style="flex: none; display: flex; flex-direction: column; gap: 8px; padding: 12px 16px 16px; background: ${s.pinnedBg ?? bg}">${s.pinned}</div>` : ''}
${s.bottom ?? ''}
<div aria-hidden="true" style="flex: none; display: flex; justify-content: center; align-items: center; height: 20px; background: ${s.barBg ?? bg}"><span style="width: 108px; height: 4px; border-radius: 2px; background: ${ctx.c('text.secondary')}; opacity: 0.6"></span></div>
${s.layer ?? ''}${fold}
</div>`;
}
const VNAME = { L: 'Light', D: 'Dark', HC: 'High contrast', AX: 'Largest text' };
const note = (k, v) => `<div style="display: flex; flex-direction: column; gap: 2px"><dt style="font-size: 11px; line-height: 14px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #5A5866">${k}</dt><dd style="margin: 0; font-size: 13px; line-height: 18px">${Array.isArray(v) ? `<ol style="margin: 0; padding-left: 18px">${v.map((x) => `<li>${x}</li>`).join('')}</ol>` : v}</dd></div>`;
// row: { id, title, desc, notes: {k: v}, variants: 'L D HC AX', screen(ctx) -> phone spec | html, proposed, frames: [{suffix,label,v,screen}] }
function rowHtml(b, r) {
  // Every row has a high-contrast frame (design standards 1.2): before the largest-text one, or a copy of a custom row's first frame.
  const vs = r.frames ? [] : r.variants.split(' ');
  if (!r.frames && !vs.includes('HC')) vs.splice(vs.includes('AX') ? vs.indexOf('AX') : vs.length, 0, 'HC');
  let frames = r.frames ?? vs.map((v, i) => ({ id: `${r.id}${'abcdefgh'[i]}`, label: VNAME[v], v, screen: r.screen }));
  if (!frames.some((f) => f.v === 'HC') && frames.some((f) => f.v === 'L')) frames = [...frames, { ...frames[0], id: `${r.id}${'abcdefgh'[frames.length]}`, v: 'HC', label: VNAME.HC }];
  const figs = frames.map((f) => { const ctx = mkCtx(f.v); const s = f.screen(ctx); return `<figure data-frame="${f.id}" data-v="${f.v}" style="margin: 0; display: flex; flex-direction: column; gap: 8px; flex: none; width: ${f.w ?? 412}px"><figcaption style="display: flex; flex-direction: column; gap: 2px; font-family: ${FAM.text}; color: #17161C"><span style="font-size: 15px; line-height: 20px; font-weight: 700">${f.id} ${esc(f.name ?? b.short)} · ${f.label}</span></figcaption>${typeof s === 'string' ? s : phone(ctx, s)}</figure>`; }).join('');
  return { n: frames.length, w: frames.reduce((x, f) => x + (f.w ?? 412) + 40, 0), ids: frames.map((f) => f.id), vs: frames.map((f) => f.v), html: `<section data-state="${esc(r.id + ' ' + r.title)}" style="display: flex; flex-direction: column; gap: 16px; padding-top: 24px; border-top: 2px solid #17161C">
<div style="display: flex; flex-direction: column; gap: 6px"><h2 style="margin: 0; font-family: ${FAM.display}; font-size: 26px; line-height: 32px; font-weight: 800; color: #17161C">${r.id} ${esc(r.title)}</h2>${r.proposed ? tagProposed(r.proposed) : ''}<p style="margin: 0; font-family: ${FAM.text}; font-size: 15px; line-height: 22px; color: #3A3944; max-width: 1100px">${r.desc}</p></div>
<div style="display: flex; gap: 40px; align-items: flex-start"><dl data-notes style="display: flex; flex-direction: column; gap: 10px; width: 340px; flex: none; margin: 0; font-family: ${FAM.text}; color: #17161C">${Object.entries(r.notes).map(([k, v]) => note(k, v)).join('')}</dl>${figs}</div>
</section>` };
}
const LEGEND = 'Android, 412 × 915 dp (the Galaxy A14 class, spec §15.1; ADR 0104). Numbered orange discs on the light frame of each row are the reading order; they and the dashed orange tags are board furniture and never ship. Largest text is AX5 or 200%, whichever is bigger, per type token; only bars and the keyboard cap at 1.6×. A dashed line on a largest-text frame marks one screen’s height; the bar under it is pinned and the content scrolls above it. At the largest text a question is one page that scrolls, and the timer setting is Untimed by default, so no timer is drawn; the points still carry the speed bonus, measured against the Standard limit (ADR 0115, D13, §10.5).';
export function board(b) { // { n, file, title, short, reqs, intro, notDrawn, rows, out, label }
  const out = b.out ?? OUT, label = b.label ?? 'DS-04 core loop'; // out: the folder written to; label: the board's ticket line
  const rows = b.rows.map((r) => rowHtml(b, r));
  const width = 48 * 2 + 340 + Math.max(...rows.map((r) => r.w));
  const body = (h) => `<div data-board style="width: ${width}px; ${h ? `height: ${h}px;` : ''} box-sizing: border-box; padding: 48px; display: flex; flex-direction: column; gap: 40px; background: #E9E6DF; color: #17161C; overflow: hidden">
<div style="display: flex; flex-direction: column; gap: 10px; max-width: 1200px"><p style="margin: 0; font-family: ${FAM.text}; font-size: 12px; line-height: 16px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #5A5866">Octoday · ${esc(label)} · ${esc(b.reqs)}</p><h1 style="margin: 0; font-family: ${FAM.display}; font-size: 56px; line-height: 60px; font-weight: 800; color: #17161C">${b.n} ${esc(b.title)}</h1><p style="margin: 0; font-family: ${FAM.text}; font-size: 17px; line-height: 25px; color: #17161C">${b.intro}</p><p style="margin: 0; font-family: ${FAM.text}; font-size: 14px; line-height: 21px; color: #3A3944"><strong>States not drawn:</strong> ${b.notDrawn}</p><p style="margin: 0; font-family: ${FAM.text}; font-size: 13px; line-height: 19px; color: #5A5866">${LEGEND}</p></div>
${rows.map((r) => r.html).join('\n')}
</div>`;
  const page = (h, extra = '') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Octoday ${esc(label.split(' ')[0])}: ${b.n} ${esc(b.title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400..900&amp;family=Inter:wght@400..800&amp;family=Roboto:wght@400;500;700&amp;family=Lexend:wght@400..800&amp;family=Noto+Sans:wght@400;600&amp;display=swap" rel="stylesheet">
<style>
body{margin:0}
</style>
</helmet>
${body(h)}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${h || 1000}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>${extra}
</body>
</html>`;
  // Measure and check in headless Chrome: board height, text outside its box, content taller than a default phone, missing variants.
  fs.mkdirSync(out, { recursive: true });
  const probe = `${out}/_probe-${b.file}`;
  fs.writeFileSync(probe, page(0, `<script>
addEventListener('load', async () => { try { await document.fonts.ready; } catch (e) {}
const out = { h: Math.ceil(document.querySelector('[data-board]').getBoundingClientRect().height), issues: [], pinned: [] };
for (const fig of document.querySelectorAll('figure[data-frame]')) { const id = fig.dataset.frame, ph = fig.querySelector('[data-phone]'), pr = ph.getBoundingClientRect();
  const main = ph.querySelector('[data-scroll]');
  if (fig.dataset.v !== 'AX' && main.scrollHeight > main.clientHeight + 1 && !main.dataset.scrolls) out.issues.push(id + ': content ' + (main.scrollHeight - main.clientHeight) + 'px taller than the screen');
  for (const el of ph.querySelectorAll('p,h1,h2,h3,span,button,a,label')) { if (el.closest('[data-ann],[data-fold],[aria-hidden=true]')) continue; const r = el.getBoundingClientRect(); if (!r.width) continue;
    if (r.right > pr.right + 1 || r.left < pr.left - 1) out.issues.push(id + ': "' + el.textContent.trim().slice(0, 30) + '" outside the phone by ' + Math.round(Math.max(r.right - pr.right, pr.left - r.left)));
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible' && el.tagName !== 'MAIN') out.issues.push(id + ': "' + el.textContent.trim().slice(0, 30) + '" clipped'); }
  const pin = ph.querySelector('[data-pinned]'); if (pin) out.pinned.push(id + ':' + Math.round(pin.getBoundingClientRect().top - pr.top) + '/' + Math.round(pr.height)); }
const pre = document.createElement('pre'); pre.id = 'probe'; pre.textContent = JSON.stringify(out); document.body.append(pre); });
</script>`));
  const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--virtual-time-budget=8000', `--window-size=${width},2000`, '--dump-dom', `file://${path.resolve(probe)}`], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const m = dom.match(/<pre id="probe">(.*?)<\/pre>/s);
  if (!m) throw new Error('probe failed for ' + b.file);
  const res = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
  if (res.h > 8000) res.issues.push(`board is ${res.h}px tall: over the canvas's 8000 limit, split it`);
  fs.writeFileSync(`${out}/${b.file}`, page(res.h));
  const frames = rows.reduce((a, r) => a + r.n, 0);
  fs.writeFileSync(`${out}/${b.file}.json`, JSON.stringify({ file: b.file, n: b.n, title: `${b.n} ${b.title}`, w: width, h: res.h, frames, ids: rows.flatMap((r) => r.ids), reqs: b.reqs, rows: b.rows.map((r, i) => ({ id: r.id, title: r.title, ids: rows[i].ids, vs: rows[i].vs, machine: r.machine ?? null })), issues: res.issues, pinned: res.pinned }, null, 1));
  console.log(`${b.file}: ${width} × ${res.h}, ${frames} frames, ${res.issues.length} issues`);
  for (const i of res.issues.slice(0, 40)) console.log('  ! ' + i);
  return res;
}

// ---------- the boards' one quiz ----------
// The Global Daily every board shows (plan §2): 8 questions, five domains, all five MVP types. Default result: 3 and 7 incorrect.
export const QUIZ = [
  { type: 'single_choice', base: 100, speed: 35, dom: 'science', text: 'Which planet has the most known moons?', options: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], answer: 'Saturn', why: 'Saturn has more than 270 confirmed moons, far ahead of Jupiter’s 95.', source: 'NASA Solar System Exploration' },
  { type: 'true_false', base: 90, speed: 36, dom: 'history', text: 'The Great Fire of London began in a bakery.', options: ['True', 'False'], answer: 'True', why: 'It began in Thomas Farriner’s bakery on Pudding Lane on 2 September 1666.', source: 'Museum of London' },
  { type: 'image_choice', base: 100, speed: 24, dom: 'geography', text: 'Which of these is the flag of Japan?', options: ['Japan', 'Bangladesh', 'Palau', 'Greenland'], answer: 'Japan', why: 'Japan’s flag is a red disc on a white field. Bangladesh sets a red disc on green; Palau, a yellow disc on blue.', source: 'CIA World Factbook' },
  { type: 'type_answer', base: 100, speed: 31, dom: 'arts', text: 'Who painted The Starry Night?', answer: 'Vincent van Gogh', aliases: ['van Gogh'], typo: 'Vincent van Goh', why: 'Van Gogh painted it in June 1889 at Saint-Rémy-de-Provence.', source: 'The Museum of Modern Art' },
  { type: 'ordering', base: 110, speed: 26, dom: 'sports', text: 'Put these Summer Olympics in order, earliest first.', options: ['Rio de Janeiro', 'Paris', 'London', 'Tokyo'], answer: ['London', 'Rio de Janeiro', 'Tokyo', 'Paris'], why: 'London hosted in 2012, Rio de Janeiro in 2016, Tokyo in 2021 and Paris in 2024.', source: 'International Olympic Committee' },
  { type: 'single_choice', base: 100, speed: 26, dom: 'science', text: 'What is the chemical symbol for gold?', options: ['Ag', 'Au', 'Gd', 'Go'], answer: 'Au', why: 'Au comes from aurum, the Latin word for gold. Ag is silver.', source: 'Royal Society of Chemistry' },
  { type: 'single_choice', base: 110, speed: 30, dom: 'history', text: 'Who was the first person to walk on the Moon?', options: ['Buzz Aldrin', 'Yuri Gagarin', 'Neil Armstrong', 'Michael Collins'], answer: 'Neil Armstrong', why: 'Neil Armstrong stepped onto the Moon on 20 July 1969, during Apollo 11.', source: 'NASA' },
  { type: 'single_choice', base: 150, speed: 61, dom: 'geography', text: 'Which is the longest river in Africa?', options: ['Congo', 'Niger', 'Zambezi', 'Nile'], answer: 'Nile', why: 'The Nile runs about 6,650 km from Lake Victoria’s basin to the Mediterranean.', source: 'Encyclopaedia Britannica' },
];
export const RESULT = ['c', 'c', 'i', 'c', 'c', 'c', 'i', 'c'];
// Progress marks while question i (0-based) is on screen; `now` becomes its result once revealed.
export const marksAt = (i, now = 'now') => [...RESULT.slice(0, i), now, ...Array(QUIZ.length - i - 1).fill('up')];

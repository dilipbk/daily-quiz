// DS-13: the app's own header and tab bar, drawn the same on iPhone and Android. Imports DS-04's lib (never edited here).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { board, mkCtx, tokens, ty, px, esc, ann } from '../ds-04/lib.mjs';
import { ic as ic7 } from '../ds-07/g-compete.mjs';

export const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
export { ty, px, esc, ann };
export const bd = (b) => board({ ...b, out: OUT, label: 'DS-13 header and tab bar' });
export const parts = (b, groups) => groups.forEach((rows, i) => bd({ ...b, file: b.file.replace('.dc.html', `-${i + 1}.dc.html`), title: `${b.title} (${i + 1} of ${groups.length})`, rows }));

// lib's mkCtx knows light, dark, high contrast light and largest text; HCD adds high contrast dark (DS-03 draws both).
const prim = (ref) => { const [r, s] = ref.replace(/[{}]/g, '').split('.'); return tokens.primitive[r][s]; };
export function ctxOf(v) {
  if (v !== 'HCD') return mkCtx(v);
  const name = 'hcDark', sem = tokens.semantic[name];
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
    if (sem[k] === undefined) return c(k, dom);
    return prim(sem[k]);
  };
  return { ...mkCtx('HC'), name, dark: true, c, cat: (dom, part) => prim(sem[`category.${dom}.${part}`]) };
}

// ---------- icons ----------
const EXTRA = {
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  compass: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM15.5 8.5l-2 5-5 2 2-5z',
};
export const ic = (n, size = 20, sw = 2) => EXTRA[n] ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"><path d="${EXTRA[n]}"/></svg>` : ic7(n, size, sw);

// ---------- device ----------
export const PLAT = { ios: { w: 402, h: 874, top: 62, name: 'iPhone' }, android: { w: 412, h: 915, top: 24, name: 'Android' } };
const SYS = "system-ui, -apple-system, 'Roboto', sans-serif";
function statusBar(ctx, p) { // device furniture, never ships: the system draws it in the colour the app asks for (dark or light content)
  const ink = ctx.c('text.primary');
  const sig = (s) => `<svg width="${18 * s}" height="${12 * s}" viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1" fill="${ink}"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="${ink}"/><rect x="10" y="3" width="3" height="9" rx="1" fill="${ink}"/><rect x="15" y="0" width="3" height="12" rx="1" fill="${ink}"/></svg>`;
  const bat = (s) => `<svg width="${27 * s}" height="${13 * s}" viewBox="0 0 27 13" aria-hidden="true"><rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="${ink}" opacity="0.5"/><rect x="2" y="2" width="17" height="9" rx="2" fill="${ink}"/><rect x="25" y="4.5" width="1.5" height="4" rx="0.75" fill="${ink}" opacity="0.5"/></svg>`;
  if (p === 'ios') return `<div aria-hidden="true" data-status style="position: relative; flex: none; height: 62px; display: flex; align-items: center; justify-content: space-between; box-sizing: border-box; padding: 4px 30px 0 52px; font-family: ${SYS}; font-size: 17px; font-weight: 600; color: ${ink}"><span>9:41</span><span style="position: absolute; left: 50%; top: 11px; width: 124px; height: 36px; margin-left: -62px; border-radius: 18px; background: #000"></span><span style="display: flex; gap: 6px; align-items: center">${sig(1)}${bat(1)}</span></div>`;
  return `<div aria-hidden="true" data-status style="flex: none; height: 24px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; font-family: ${SYS}; font-size: 13px; font-weight: 500; color: ${ink}"><span>9:41</span><span style="display: flex; gap: 6px; align-items: center">${sig(0.8)}${bat(0.8)}</span></div>`;
}
function homeArea(ctx, p, nav, bg) { // the home indicator, or Android's gesture handle or three buttons; the app's colour runs under it
  const ink = ctx.c('text.primary'), soft = ctx.c('text.secondary');
  if (p === 'ios') return `<div aria-hidden="true" data-home style="flex: none; height: 34px; box-sizing: border-box; display: flex; justify-content: center; align-items: flex-end; padding-bottom: 8px; background: ${bg}"><span style="width: 134px; height: 5px; border-radius: 3px; background: ${ink}"></span></div>`;
  if (nav === 'buttons') return `<div aria-hidden="true" data-home style="flex: none; height: 48px; display: flex; justify-content: space-around; align-items: center; padding: 0 48px; background: ${bg}; color: ${soft}"><svg width="20" height="20" viewBox="0 0 20 20"><path d="M14 3L5 10l9 7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2"/></svg><svg width="20" height="20" viewBox="0 0 20 20"><rect x="4" y="4" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/></svg></div>`;
  return `<div aria-hidden="true" data-home style="flex: none; height: 24px; display: flex; justify-content: center; align-items: center; background: ${bg}"><span style="width: 108px; height: 4px; border-radius: 2px; background: ${soft}"></span></div>`;
}
// s: { top (header with its status bar), head (anything under a bare status bar), body, shift (px scrolled), pinned, tabs, kb, nav: 'gesture' | 'buttons', bg, homeBg, layer, pad }
export function frame(ctx, p, s) {
  const P = PLAT[p], bg = s.bg ?? ctx.c('bg');
  const homeBg = s.homeBg ?? (s.kb ? ctx.c('surface.sunken') : s.tabs ? ctx.c('surface') : bg);
  const body = s.shift ? `<div style="flex: none; display: flex; flex-direction: column; gap: 12px; margin-top: -${s.shift}px">${s.body}</div>` : s.body ?? '';
  return `<div data-phone data-platform="${p}" style="position: relative; width: ${P.w}px; height: ${P.h}px; box-sizing: border-box; display: flex; flex-direction: column; background: ${bg}; color: ${ctx.c('text.primary')}; border-radius: ${p === 'ios' ? 56 : 28}px; outline: 1px solid #A9A6B5; overflow: hidden">
${s.top ?? statusBar(ctx, p) + (s.head ?? '')}
<main data-scroll data-scrolls="1" style="flex: 1; min-height: 0; overflow: hidden; display: flex; flex-direction: column; gap: 12px; padding: ${s.pad ?? '8px 16px 16px'}">${body}</main>
${s.pinned ? `<div data-pinned style="flex: none; display: flex; flex-direction: column; padding: 12px 16px; background: ${bg}">${s.pinned}</div>` : ''}${s.tabs ?? ''}${s.kb ?? ''}
${homeArea(ctx, p, s.nav, homeBg)}${s.layer ?? ''}
</div>`;
}

// ---------- header ----------
// The header is part of the page: `bg`, no shadow. A divider appears once the content scrolls under it; high contrast always shows it.
export const top = (ctx, p, head, o = {}) => `<div data-chrome="header" style="flex: none; position: relative; z-index: 2; background: ${ctx.c('bg')}; border-bottom: ${ctx.hc ? 2 : 1}px solid ${o.scrolled || ctx.hc ? ctx.c('border') : 'transparent'}">${statusBar(ctx, p)}${head}</div>`;
const ring = (ctx, st) => (st === 'focus' ? `outline: 2px solid ${ctx.c('focus.ring')}; outline-offset: -2px;` : '');
// Header buttons: 48 × 48 target on both platforms; pressed shows a 40 disc of surface.sunken.
export const iconBtn = (ctx, name, label, o = {}) => ann(ctx, o.an, `<button aria-label="${esc(label)}"${o.menu ? ' aria-haspopup="menu"' : ''} style="flex: none; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 14px; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer; ${ring(ctx, o.state)}"><span style="display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 20px; ${o.state === 'pressed' ? `background: ${ctx.c('surface.sunken')}; transform: scale(0.94);` : ''} ${o.state === 'pressed' && ctx.hc ? `box-shadow: inset 0 0 0 2px ${ctx.c('text.primary')};` : ''}">${ic(name, 24)}</span></button>`);
export const labelBtn = (ctx, name, text, o = {}) => ann(ctx, o.an, `<button style="flex: none; display: flex; align-items: center; min-height: 48px; padding: 0; border: 0; border-radius: 14px; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer; ${ring(ctx, o.state)}"><span style="display: flex; align-items: center; gap: 8px; min-height: 40px; box-sizing: border-box; padding: 4px 16px 4px 12px; border-radius: 20px; border: ${ctx.hc ? 2 : 1}px solid ${ctx.c('border.strong')}; ${o.state === 'pressed' ? `background: ${ctx.c('surface.sunken')}; transform: scale(0.94);` : ''} ${o.state === 'pressed' && ctx.hc ? `box-shadow: inset 0 0 0 2px ${ctx.c('text.primary')};` : ''} ${ty(ctx, 'callout', { chrome: true, w: 600 })}">${ic(name, 20)}${esc(text)}</span></button>`);
// o: { title, sub, back: true, backState, actions: [html], an (title), subAn, backAn, below (a row under the bar, e.g. search) }
export function header(ctx, o) {
  const root = !o.back;
  const lead = o.back ? iconBtn(ctx, 'back', 'Back', { an: o.backAn, state: o.backState }) : '';
  const title = `<div style="flex: 1 1 ${ctx.ax ? 220 : 120}px; min-width: 0; display: flex; flex-direction: column">${ann(ctx, o.an, `<h1 style="margin: 0; ${ty(ctx, root ? 'title2' : 'title3', { chrome: true, w: 800 })} color: ${ctx.c('text.primary')}; overflow-wrap: break-word">${esc(o.title)}</h1>`)}${o.sub ? ann(ctx, o.subAn, `<p style="margin: 0; ${ty(ctx, 'footnote', { chrome: true, w: 500 })} color: ${ctx.c('text.secondary')}">${esc(o.sub)}</p>`) : ''}</div>`;
  const acts = o.actions?.length ? `<div style="flex: none; margin-left: auto; display: flex; align-items: center; gap: 8px">${o.actions.join('')}</div>` : '';
  return `<div style="display: flex; flex-wrap: wrap; align-items: center; column-gap: 4px; min-height: 56px; box-sizing: border-box; padding: 4px ${acts ? 8 : 16}px 4px ${o.back ? 4 : 16}px">${lead}${title}${acts}</div>${o.below ?? ''}`;
}
const pressBg = (ctx, st) => (st === 'pressed' ? `background: ${ctx.c('surface.sunken')};` : '');
// StreakFlame inline (DS-03 12.1, DS-04): solid flame once today's session counts, outline before; Inter tabular figures.
export const streakLabel = (n, lit) => `Streak: ${n} ${n === 1 ? 'day' : 'days'}. ${lit ? 'Played today.' : 'Not played yet today.'}`;
export function streakChip(ctx, n, o = {}) {
  const lit = !!o.lit;
  return `<button aria-label="${esc(o.aria ?? streakLabel(n, lit))}" style="flex: none; display: flex; align-items: center; min-height: 48px; padding: 0 4px; border: 0; border-radius: 14px; background: transparent; cursor: pointer; ${ring(ctx, o.state)}"><span style="display: flex; align-items: center; gap: 4px; min-height: 32px; box-sizing: border-box; padding: 0 12px 0 8px; border: ${ctx.hc ? 2 : 1}px solid ${ctx.c('border.strong')}; border-radius: 8px; color: ${ctx.c('text.primary')}; ${pressBg(ctx, o.state)} ${o.state === 'pressed' ? 'transform: scale(0.94);' : ''} ${o.state === 'pressed' && ctx.hc ? `box-shadow: inset 0 0 0 2px ${ctx.c('text.primary')};` : ''} ${ty(ctx, 'footnote', { chrome: true, w: 600, tnum: true })}"><svg width="${px(ctx, 18, true)}" height="${px(ctx, 18, true)}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.4 2.5c.6 3.2 2.3 4.6 3.8 6.4 1.4 1.7 2.3 3.5 2.3 5.6a6.5 6.5 0 0 1-13 0c0-1.9.8-3.6 2-4.9.2 1.5.8 2.5 1.8 3 .1-3.6 1-7.2 3.1-10.1z" fill="${lit ? ctx.c('streak.lit') : 'none'}" stroke="${lit ? 'none' : ctx.c('streak.inactive')}" stroke-width="1.8"/></svg>${n}</span></button>`;
}
export const avatarBtn = (ctx, o = {}) => `<button aria-label="${esc(o.aria ?? 'Profile')}" style="flex: none; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 14px; background: transparent; cursor: pointer; ${ring(ctx, o.state)}"><span style="display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 20px; ${o.state === 'pressed' ? `background: ${ctx.c('surface.sunken')}; transform: scale(0.94);` : ''} ${o.state === 'pressed' && ctx.hc ? `box-shadow: inset 0 0 0 2px ${ctx.c('text.primary')};` : ''}"><span style="display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; box-sizing: border-box; border-radius: 18px; background: ${ctx.c('surface.sunken')}; border: 2px solid ${ctx.c('border.strong')}; color: ${ctx.c('text.primary')}; font-family: 'Figtree', sans-serif; font-size: 13px; font-weight: 700">QF</span></span></button>`;
export const DATE = 'Sunday, December 20';
export const todayHead = (ctx, o = {}) => header(ctx, { title: o.title ?? 'Today', sub: o.sub ?? DATE, an: o.an ? 1 : 0, subAn: o.an ? 2 : 0, actions: [ann(ctx, o.an ? 3 : 0, streakChip(ctx, o.streak ?? 12, { lit: o.lit, state: o.streakState, aria: o.streakAria })), ann(ctx, o.an ? 4 : 0, avatarBtn(ctx, { state: o.avatarState, aria: o.avatarAria }))] });

// ---------- tab bar ----------
export const TABS = [['Today', 'sun'], ['Explore', 'compass'], ['Compete', 'trophy'], ['Profile', 'user']];
export const challenges = (n) => `${n} ${n === 1 ? 'challenge' : 'challenges'} for you to play`;
// o: { active, explore (four tabs), pressed, focus, badge: { Compete: 2 }, labels: { Compete: 'Wettbe&shy;werb' }, an (first number) }
export function tabBar(ctx, o = {}) {
  const list = TABS.filter(([t]) => o.explore || t !== 'Explore'), active = o.active ?? 'Today';
  const items = list.map(([t, name], i) => {
    const sel = t === active, pressed = o.pressed === t, n = o.badge?.[t];
    const shape = sel ? ctx.c('brand') : pressed ? ctx.c('surface.sunken') : 'transparent';
    const badge = n ? `<span aria-hidden="true" style="position: absolute; top: -4px; left: 38px; min-width: ${px(ctx, 20, true)}px; height: ${px(ctx, 20, true)}px; box-sizing: border-box; padding: 0 4px; display: flex; align-items: center; justify-content: center; border-radius: 999px; background: ${ctx.c('brand')}; color: ${ctx.c('brand.contrast')}; outline: 2px solid ${ctx.c('surface')}; ${ty(ctx, 'caption', { chrome: true, w: 700, tnum: true })}">${n > 9 ? '9+' : n}</span>` : '';
    const label = o.labels?.[t] ?? t;
    const item = `<a href="#" role="tab" aria-selected="${sel}" aria-label="${esc(label.replace(/&shy;/g, ''))}"${n ? ` aria-description="${esc(challenges(n))}"` : ''} style="flex: 1 1 0; min-width: 0; min-height: 64px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 0 4px; border-radius: 12px; text-decoration: none; color: ${sel ? ctx.c('text.primary') : ctx.c('text.secondary')}; ${o.focus === t ? `outline: 2px solid ${ctx.c('focus.ring')}; outline-offset: -2px;` : ''}"><span style="position: relative; flex: none; display: flex; align-items: center; justify-content: center; width: 56px; height: 32px; border-radius: 17px 13px 18px 12px; background: ${shape}; color: ${sel ? ctx.c('brand.contrast') : pressed ? ctx.c('text.primary') : ctx.c('text.secondary')}; ${pressed ? `transform: scale(0.94);${ctx.hc ? ` box-shadow: inset 0 0 0 2px ${ctx.c('text.primary')};` : ''}` : ''}">${ic(name, 24, sel ? 2.2 : 1.9)}${badge}</span><span style="max-width: 100%; text-align: center; overflow-wrap: normal; hyphens: manual; ${ty(ctx, 'caption', { chrome: true, w: sel ? 700 : 600 })}">${label}</span></a>`;
    return ann(ctx, o.an ? o.an + i : 0, item, 'flex: 1 1 0; min-width: 0; display: flex');
  }).join('');
  return `<nav role="tablist" aria-label="Tabs" style="flex: none; display: flex; gap: 8px; padding: 0 8px; background: ${ctx.c('surface')}; ${ctx.hc ? `border-top: 2px solid ${ctx.c('border')};` : ''}">${items}</nav>`;
}

// ---------- frames ----------
const TH = { L: 'Light', D: 'Dark', HC: 'High contrast light', HCD: 'High contrast dark', AX: 'Largest text' };
// One frame per platform × theme; screen(ctx, p) returns frame()'s spec.
export function frames(id, screen, vs = 'L D HC HCD AX', plats = ['ios', 'android']) {
  const out = []; let i = 0;
  for (const p of plats) for (const v of vs.split(' ')) out.push({ id: `${id}${'abcdefghijklmnop'[i++]}`, name: PLAT[p].name, label: TH[v], v: v === 'HCD' ? 'HC' : v, w: PLAT[p].w, screen: (c) => { const ctx = v === 'HCD' ? ctxOf(v) : c; return frame(ctx, p, screen(ctx, p)); } });
  return out;
}
export const row = (id, title, desc, notes, screen, vs, plats) => ({ id, title, desc, notes, frames: frames(id, screen, vs, plats) });

// A canvas page of its own; keys `ds13-` only.
export function writeCanvas(basePath) {
  const base = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  const metas = fs.readdirSync(OUT).filter((f) => f.startsWith('ds13-') && f.endsWith('.dc.html.json')).map((f) => JSON.parse(fs.readFileSync(`${OUT}/${f}`, 'utf8'))).sort((a, b) => a.file.localeCompare(b.file));
  const PAGE = 'chrome';
  if (!base.pages.some((p) => p.id === PAGE)) base.pages.push({ id: PAGE, name: 'Header and tab bar (DS-13)' });
  for (const k of Object.keys(base.boards)) if (k.startsWith('ds13-')) delete base.boards[k];
  base.order = base.order.filter((k) => !k.startsWith('ds13-'));
  for (const k of Object.keys(base.notes)) if (k.startsWith('ds13row')) delete base.notes[k];
  const groups = [['Header (DS-13): tab roots, pushed screens, scrolled and at rest', (n) => n <= 2], ['Tab bar (DS-13): states, badge, keyboard, play screen, system bars', (n) => n >= 3]];
  let y = 0;
  groups.forEach(([text, pick], gi) => { const r = metas.filter((m) => pick(m.n)); if (!r.length) return;
    let x = 0, maxH = 0; for (const m of r) { base.boards[m.file] = { x, y, w: m.w, h: m.h, title: m.title, page: PAGE }; base.order.push(m.file); x += m.w + 80; maxH = Math.max(maxH, m.h); }
    base.notes[`ds13row${gi}`] = { x: 0, y: y - 240, text, kind: 'title1', maxW: x - 80, page: PAGE }; y += maxH + 360; });
  fs.writeFileSync(`${OUT}/canvas.json`, JSON.stringify(base));
  console.log('boards on page:', metas.length, 'frames:', metas.reduce((a, m) => a + m.frames, 0));
}

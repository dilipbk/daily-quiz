// DS-07 part B helpers: profile, badges and the Settings lists (Material list items, switch, slider, dialogs; DS-03 16.5, 16.6).
// Built on DS-04's lib and part A's helpers (neither copied nor edited).
import { ty, px, esc, icon, mascot, button, appBar, ann, tabBar, offlineBanner } from '../ds-04/lib.mjs';
import { skel } from '../ds-04/g-today.mjs';
import { bd, parts, avatar, tag, ic, empty, h, p, toastTab, toastTop } from './g-compete.mjs';

export { bd, parts, avatar, tag, ic, empty, h, p, toastTab, toastTop, ty, px, esc, icon, mascot, button, appBar, ann, tabBar, offlineBanner, skel };

const PATHS = { gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13.5l1.6 1.2-2 3.5-1.9-.8a7.600 7.600 0 0 1-2 1.200L14.800 20.600h-4l-.3-2a7.600 7.600 0 0 1-2-1.200l-1.900.8-2-3.500 1.600-1.200a7.700 7.700 0 0 1 0-2.400L3.600 9.300l2-3.500 1.900.8a7.600 7.600 0 0 1 2-1.200l.3-2h4l.3 2a7.600 7.600 0 0 1 2 1.200l1.900-.8 2 3.500-1.600 1.200a7.700 7.700 0 0 1 0 2.400z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4', access: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6.500v.5M7.500 9.500h9M12 9.500v4M9.500 17.500l2.500-4 2.500 4',
  speaker: 'M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11', shield: 'M12 3l7.500 3v5.500c0 4.500-3.200 8-7.500 9.500-4.300-1.500-7.500-5-7.500-9.500V6z',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.6.300-1 .8-1 1.500v.5M12 17v.5', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.500V8',
  external: 'M14 4h6v6M20 4l-8.500 8.500M18 14v5H5V6h5', download: 'M12 3.500v11M7.500 10l4.500 4.500 4.500-4.500M4.500 19.500h15' };
export const si = (n, size = 24) => PATHS[n] ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"><path d="${PATHS[n]}"/></svg>` : n === 'block' ? ic('block', size) : icon(n, size);

export const ME = { user: 'Quinn', ini: 'QF', email: 'quinn.f@example.com' };
const N = "'Roboto', system-ui, sans-serif";
const f = (ctx) => (ctx.ax ? 2 : 1); // Material list text is system type: it scales uncapped, as DS-03 16.5 and 16.6 draw it
export const nat = (ctx, size, line, w = 400) => `font-family: ${N}; font-size: ${size * f(ctx)}px; line-height: ${line * f(ctx)}px; font-weight: ${w};`;

// Material switch (DS-03 16.5): on is the brand track with a checked thumb; off is the outlined track. 52 × 32 drawn, 48 tall target.
export function sw(ctx, on, o = {}) {
  const fg = ctx.c('text.primary');
  const track = on ? `background: ${ctx.c('brand')}; border: 2px solid ${ctx.hc ? fg : ctx.c('brand')};` : `background: ${ctx.c('surface.sunken')}; border: 2px solid ${ctx.hc ? fg : ctx.c('border.strong')};`;
  const thumb = on ? `<span style="position: absolute; right: 2px; top: 2px; display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 12px; background: ${ctx.c('brand.contrast')}; color: ${ctx.c('brand')}">${icon('check', 16, 3)}</span>`
    : `<span style="position: absolute; left: 6px; top: 6px; width: 16px; height: 16px; border-radius: 8px; background: ${ctx.hc ? fg : ctx.c('border.strong')}"></span>`;
  return `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; height: 48px; ${o.disabled ? 'opacity: 0.38;' : ''}"><span style="position: relative; display: block; width: 52px; height: 32px; box-sizing: border-box; border-radius: 16px; ${track}">${thumb}</span></span>`;
}
// Material slider: 48 tall; the active track and handle in the brand colour, the value in words beside it.
export function slider(ctx, pct, o = {}) {
  const fg = ctx.c('text.primary'), edge = ctx.hc ? `border: 2px solid ${fg};` : '';
  return `<span aria-hidden="true" style="flex: 1; min-width: 120px; position: relative; display: flex; align-items: center; height: 48px; ${o.disabled ? 'opacity: 0.38;' : ''}"><span style="flex: ${pct}; height: 8px; box-sizing: border-box; border-radius: 4px 0 0 4px; background: ${ctx.c('brand')}; ${edge}"></span><span style="flex: none; width: 4px; height: 44px; margin: 0 6px; border-radius: 2px; background: ${ctx.c('brand')}"></span><span style="flex: ${100 - pct}; height: 8px; box-sizing: border-box; border-radius: 0 4px 4px 0; background: ${ctx.c('surface.sunken')}; ${ctx.hc ? edge : `border: 1px solid ${ctx.c('border.strong')};`}"></span></span>`;
}
const radio = (ctx, on) => `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: ${px(ctx, 20, true)}px; height: ${px(ctx, 20, true)}px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${on ? ctx.c('text.primary') : ctx.c('text.secondary')}">${on ? `<span style="width: ${px(ctx, 10, true)}px; height: ${px(ctx, 10, true)}px; border-radius: 999px; background: ${ctx.c('text.primary')}"></span>` : ''}</span>`;
const check = (ctx, on, dis) => `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: ${px(ctx, 18, true)}px; height: ${px(ctx, 18, true)}px; box-sizing: border-box; border-radius: 2px; ${on ? `background: ${ctx.c('text.primary')}; color: ${ctx.c('text.inverse')};` : `border: 2px solid ${ctx.c('text.secondary')};`} ${dis ? 'opacity: 0.38;' : ''}">${on ? icon('check', px(ctx, 14, true), 3) : ''}</span>`;

// Material list item. o: label, sub, lead (icon name), trail: 'none' (default; no chevrons on Android, DS-03 16.5) | 'external' | 'switch' | 'radio' | 'check' | 'slider' | text,
// on, pct, disabled, role, aria, danger, an. At the largest text the leading icon drops and a switch, slider or trailing value moves under its label.
export function row(ctx, o) {
  const fg = o.danger ? ctx.c('error') : ctx.c('text.primary');
  const ctl = { switch: () => sw(ctx, o.on, o), slider: () => slider(ctx, o.pct, o), radio: () => radio(ctx, o.on), check: () => check(ctx, o.on, o.disabled),
    external: () => `<span style="display: flex; color: ${ctx.c('text.secondary')}">${si('external', px(ctx, 20, true))}</span>`, none: () => '' }[o.trail ?? 'none'];
  const trail = ctl ? ctl() : `<span style="${ctx.ax ? '' : 'max-width: 60%; text-align: end;'} ${nat(ctx, 14, 20)} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere; font-variant-numeric: tabular-nums">${esc(o.trail)}</span>`;
  const lead = o.lead && !ctx.ax ? `<span style="display: flex; color: ${fg}">${si(o.lead)}</span>` : '';
  const pre = o.trail === 'radio' || o.trail === 'check';
  const under = ctx.ax && (o.trail === 'switch' || o.trail === 'slider' || !ctl);
  const text = `<span style="flex: 1; min-width: 0; display: flex; flex-direction: column"><span style="${nat(ctx, 16, 24, o.bold ? 500 : 400)} color: ${o.disabled ? ctx.c('text.secondary') : fg}; overflow-wrap: anywhere">${esc(o.label)}</span>${o.sub ? `<span style="${nat(ctx, 14, 20)} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere; font-variant-numeric: tabular-nums">${esc(o.sub)}</span>` : ''}</span>`;
  const role = o.role ?? { switch: 'switch', slider: 'slider', radio: 'radio', check: 'checkbox' }[o.trail] ?? 'button';
  const st = o.trail === 'switch' || o.trail === 'check' ? ` aria-checked="${!!o.on}"` : o.trail === 'radio' ? ` aria-checked="${!!o.on}"` : '';
  const inner = under ? `<span style="display: flex; flex-direction: column; gap: 4px; width: 100%">${text}${trail}</span>` : pre ? `${trail}${text}` : `${lead}${text}${trail}`;
  return ann(ctx, o.an, `<div role="${role}"${st}${o.disabled ? ' aria-disabled="true"' : ''} aria-label="${esc(o.aria ?? [o.label, o.sub].filter(Boolean).join(', ').replaceAll(' · ', ', '))}" style="display: flex; align-items: center; gap: 16px; min-height: ${o.sub ? 72 : 56}px; box-sizing: border-box; padding: 8px ${under ? 0 : 0}px; ${o.sel ? `background: ${ctx.c('surface.sunken')}; margin: 0 -16px; padding: 8px 16px;` : ''}">${inner}</div>`);
}
// A group: Material subheader, its rows, its footer. o.an numbers the heading.
export const group = (ctx, title, rows, foot, o = {}) => `<section style="display: flex; flex-direction: column">${title ? ann(ctx, o.an, `<h2 style="margin: 8px 0 0; ${nat(ctx, 14, 20, 500)} color: ${ctx.c('text.secondary')}; min-height: ${px(ctx, 40, true)}px; display: flex; align-items: flex-end">${esc(title)}</h2>`) : ''}${rows.join('')}${foot ? ann(ctx, o.anFoot, `<p style="margin: 4px 0 8px; ${nat(ctx, 14, 20)} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${foot}</p>`) : ''}</section>`;
export const divider = (ctx) => `<div aria-hidden="true" style="flex: none; height: 1px; margin: 4px 0; background: ${ctx.c('border')}"></div>`;

// A Settings screen: the native header with Back, no tab bar (a stack above the tabs). The list scrolls when it is taller than the screen.
export const set = (ctx, title, body, o = {}) => ({ top: appBar(ctx, title, { back: true, an: o.an }) + (o.banner ?? ''), body: `<div style="display: flex; flex-direction: column; gap: 0">${body.join('')}</div>`, barBg: ctx.c('bg'), bodyStyle: o.scrolls ? 'overflow: hidden" data-scrolls="1' : '', layer: o.layer, pinned: o.pinned, oneScreen: o.oneScreen });

// Material dialog with confirm buttons (time pickers, quiet hours). body is HTML.
export function dialog(ctx, title, body, acts = ['Cancel', 'Save']) {
  const fg = ctx.c('text.primary');
  return `<div data-layer style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(0,0,0,0.5); z-index: 10"><div role="dialog" aria-label="${esc(title)}" style="width: 100%; max-width: 340px; box-sizing: border-box; padding: 24px 24px 12px; border-radius: 28px; background: ${ctx.c('surface.raised')}; ${ctx.hc ? `border: 2px solid ${fg};` : ''} color: ${fg}; display: flex; flex-direction: column; gap: 16px"><h2 style="margin: 0; font-family: ${N}; font-size: ${ctx.ax ? 40 : 24}px; line-height: ${ctx.ax ? 48 : 32}px; font-weight: 400">${esc(title)}</h2>${body}<div style="display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px">${acts.map((a) => `<button style="min-height: 48px; min-width: 48px; padding: 8px 12px; border: 0; background: transparent; color: ${fg}; cursor: pointer; ${nat(ctx, 14, 20, 500)}">${esc(a)}</button>`).join('')}</div></div></div>`;
}
// Stand-in for the platform time picker (Material, keyboard entry): it never ships; the system draws it.
export function timeInput(ctx, hh, mm, pm) {
  const fg = ctx.c('text.primary'), box = (t, on) => `<span style="flex: 1; display: flex; align-items: center; justify-content: center; min-height: ${px(ctx, 72, true)}px; border-radius: 8px; background: ${on ? ctx.c('surface.sunken') : ctx.c('surface')}; ${on || ctx.hc ? `border: 2px solid ${fg};` : `border: 1px solid ${ctx.c('border.strong')};`} font-family: ${N}; font-size: ${ctx.ax ? 64 : 45}px; line-height: 1; font-variant-numeric: tabular-nums">${t}</span>`;
  const ampm = `<span style="flex: none; display: flex; flex-direction: column; border-radius: 8px; border: 1px solid ${ctx.hc ? fg : ctx.c('border.strong')}; overflow: hidden; ${nat(ctx, 14, 20, 500)}">${['AM', 'PM'].map((x) => `<span style="flex: 1; display: flex; align-items: center; justify-content: center; min-height: 36px; padding: 0 12px; ${(x === 'PM') === pm ? `background: ${ctx.c('surface.sunken')}; font-weight: 700;` : ''}">${x}</span>`).join('')}</span>`;
  return `<span style="${nat(ctx, 12, 16, 500)} color: ${ctx.c('text.secondary')}">Enter time</span><div aria-label="${hh}:${mm} ${pm ? 'PM' : 'AM'}" style="display: flex; align-items: stretch; gap: 8px">${box(hh, true)}<span style="display: flex; align-items: center; font-family: ${N}; font-size: 45px">:</span>${box(mm)}${ampm}</div><span data-furniture style="align-self: flex-start; padding: 2px 6px; border: 1px dashed ${ctx.dark ? "#FB923C" : "#C2410C"}; color: ${ctx.dark ? "#FB923C" : "#C2410C"}; font-family: Inter, sans-serif; font-size: 11px; font-weight: 700">STAND-IN · the platform’s own picker</span>`;
}
export const dialogP = (ctx, text) => `<p style="margin: 0; ${nat(ctx, 14, 20)} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(text)}</p>`;
export const dialogRow = (ctx, label, value) => `<div role="button" aria-label="${esc(label)}, ${esc(value)}" style="display: flex; ${ctx.ax ? 'flex-direction: column; align-items: flex-start; padding: 8px 0;' : 'align-items: center; justify-content: space-between; flex-wrap: wrap;'} gap: ${ctx.ax ? 4 : 12}px; min-height: 56px"><span style="${nat(ctx, 16, 24)}">${esc(label)}</span><span style="${nat(ctx, 16, 24, 500)} padding: 4px 12px; border-radius: 8px; background: ${ctx.c('surface.sunken')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''} font-variant-numeric: tabular-nums">${esc(value)}</span></div>`;

// ---------- profile ----------
// LevelBadge 12.3: the ink hexagon, its number capped chrome (1.6×). Hidden: the words "Level 6" beside it carry the level.
export const levelBadge = (ctx, n, size = 32) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" style="flex: none"><path d="M16 1.500 29 8.600 28.400 23.800 16 30.500 3.300 23.400 3 8.300z" fill="${ctx.c('level.bg')}" stroke="${ctx.c('text.primary')}" stroke-width="${ctx.hc ? 2 : 0}"/><text x="16" y="21" text-anchor="middle" font-family="Figtree, Inter, sans-serif" font-size="14" font-weight="800" fill="${ctx.c('level.text')}">${n}</text></svg>`;
// Avatar Xl 96 with the LevelBadge on its corner (13.3).
export const avatarXl = (ctx, ini = ME.ini, lvl = 6) => `<span aria-hidden="true" style="position: relative; flex: none; display: flex">${avatar(ctx, ini, 96)}<span style="position: absolute; right: -4px; bottom: -4px">${levelBadge(ctx, lvl, 32)}</span></span>`;
// XPBar 12.2: "14 of 120 XP to level 7"; the gold fill keeps its ink edge.
export function xpBar(ctx, at, range, lvl, an, o = {}) {
  const pct = Math.round(100 * at / range);
  return ann(ctx, an, `<div role="progressbar" aria-label="Level ${lvl}. ${at} of ${range} XP to level ${lvl + 1}." style="display: flex; flex-direction: column; gap: 6px"><div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; ${ty(ctx, 'footnote', { w: 600, tnum: true })} color: ${ctx.c('text.primary')}">${o.noLevel ? '' : `<span>Level ${lvl}</span>`}<span style="color: ${ctx.c('text.secondary')}">${at} of ${range} XP to level ${lvl + 1}</span></div><span aria-hidden="true" style="display: block; height: 12px; box-sizing: border-box; border-radius: 999px; background: ${ctx.c('xpbar.track')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : ''}">${pct ? `<span style="display: block; width: ${Math.max(pct, 6)}%; height: 100%; box-sizing: border-box; border-radius: 999px; background: ${ctx.c('xpbar.fill')}; border: 1.5px solid ${ctx.c('xpbar.edge')}"></span>` : ''}</span></div>`);
}
// Summary list row (DS-04 decision 49): leading icon, label, value; the icon column drops at the largest text.
export const stat = (ctx, iconName, label, value, o = {}) => ann(ctx, o.an, `<div role="text" aria-label="${esc(o.aria ?? `${label}: ${value}`)}" style="display: flex; align-items: center; gap: 12px; min-height: 48px; ${ctx.ax ? 'flex-wrap: wrap; row-gap: 0;' : ''}">${ctx.ax ? '' : `<span style="display: flex; color: ${o.tint ?? ctx.c('text.primary')}">${iconName === 'flame' ? flame(ctx, o.lit) : si(iconName, 24)}</span>`}<span style="flex: ${ctx.ax ? '1 0 100%' : 1}; min-width: 0; ${ty(ctx, 'callout')} color: ${ctx.c('text.secondary')}">${esc(label)}</span><span style="${ty(ctx, 'headline', { tnum: true })} color: ${ctx.c('text.primary')}">${esc(value)}</span></div>`);
const flame = (ctx, lit) => `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.400 2.500c.6 3.200 2.300 4.600 3.800 6.400 1.400 1.700 2.300 3.500 2.300 5.600a6.500 6.500 0 0 1-13 0c0-1.900.8-3.600 2-4.900.2 1.500.8 2.500 1.800 3 .1-3.600 1-7.200 3.100-10.100z" fill="${lit ? ctx.c('streak') : 'none'}" stroke="${lit ? (ctx.hc ? ctx.c('text.primary') : 'none') : ctx.c('text.primary')}" stroke-width="2"/></svg>`;
export const statList = (ctx, rows) => `<div style="display: flex; flex-direction: column; padding: 4px 16px; border-radius: 21px 17px 23px 15px; background: ${ctx.c('card.bg')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border')};` : ''}">${rows.join(`<div aria-hidden="true" style="height: 1px; background: ${ctx.c('border')}"></div>`)}</div>`;
export const profileTab = (ctx, body, o = {}) => ({ top: appBar(ctx, 'Profile', { an: o.an, trail: ann(ctx, o.anGear, `<button aria-label="Settings" style="display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer">${si('gear', 24)}</button>`) }) + (o.banner ?? ''), bottom: tabBar(ctx, 'Profile'), barBg: ctx.c('surface'), body: body.join(''), bodyStyle: o.scrolls ? 'overflow: hidden" data-scrolls="1' : '', layer: o.layer });

// ---------- badges (BDG-01): the core set of 15; names and goals are sample content for BE's catalogue ----------
// [name, kind: streak | perfect | topic | challenge, domain or null, state: on | new | locked | progress, goal, count]
export const BADGES = [
  ['3-day streak', 'streak', null, 'on', 'Play 3 days in a row.'], ['7-day streak', 'streak', null, 'on', 'Play 7 days in a row.'], ['14-day streak', 'streak', null, 'on', 'Play 14 days in a row.'],
  ['30-day streak', 'streak', null, 'progress', 'Play 30 days in a row.', [12, 30]], ['50-day streak', 'streak', null, 'locked', 'Play 50 days in a row.'], ['100-day streak', 'streak', null, 'locked', 'Play 100 days in a row.'],
  ['365-day streak', 'streak', null, 'locked', 'Play every day for a year.'], ['Perfect score', 'perfect', null, 'on', 'Get every answer right in any quiz.'], ['Perfect day', 'perfect', null, 'locked', 'Get every answer right in the Global Daily.'],
  ['Lab regular', 'topic', 'science', 'on', 'Answer 50 Science questions right.'], ['Globetrotter', 'topic', 'geography', 'new', 'Answer 50 Geography questions right.'], ['Time traveller', 'topic', 'history', 'progress', 'Answer 50 History questions right.', [31, 50]],
  ['Bookworm', 'topic', 'arts', 'progress', 'Answer 50 Arts & Literature questions right.', [6, 50]], ['First win', 'challenge', null, 'on', 'Win a challenge. A draw doesn’t count.'], ['Five wins', 'challenge', null, 'progress', 'Win 5 challenges. A draw doesn’t count.', [2, 5]]];
const DATES = { '3-day streak': 'October 9', '7-day streak': 'October 13', '14-day streak': 'November 22', 'Perfect score': 'November 2', 'Lab regular': 'November 30', 'Globetrotter': 'December 13', 'First win': 'December 6' };
export const earnedOn = (name) => DATES[name];
const KIND_ICON = { streak: 'flame', perfect: 'star', challenge: 'trophy' };
const CAT = { science: 'flask', geography: 'globe', history: 'column', arts: 'palette' };
export const badgeAria = ([name, , , st, goal, cnt]) => st === 'on' ? `${name}. Unlocked.` : st === 'new' ? `${name}. New.` : st === 'progress' ? `${name}. Locked, ${cnt[0]} of ${cnt[1]}. ${goal}` : `${name}. Locked. ${goal}`;
// The disc (unlocked) or the sunken lock (locked), 104 on a grid; size changes for the sheet.
export function badgeArt(ctx, b, size = 72) {
  const [, kind, dom, st] = b;
  if (st === 'locked' || st === 'progress') return `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: ${size}px; height: ${size}px; box-sizing: border-box; border-radius: 999px; background: ${ctx.c('badge.locked.bg')}; color: ${ctx.c('badge.locked.mark')}; border: 2px dashed ${ctx.hc ? ctx.c('text.primary') : ctx.c('border.strong')}">${icon('lock', Math.round(size * 0.4))}</span>`;
  const [bg, fg] = dom ? [ctx.cat(dom, 'fill'), ctx.cat(dom, 'onFill')] : kind === 'streak' ? [ctx.c('streak.tint'), ctx.c('text.primary')] : kind === 'perfect' ? [ctx.c('xp.fill'), ctx.c('xp.onFill')] : [ctx.c('brand'), ctx.c('brand.contrast')];
  const art = dom ? icon(CAT[dom], Math.round(size * 0.45)) : kind === 'streak' ? flame(ctx, true).replace('width="24" height="24"', `width="${Math.round(size * 0.5)}" height="${Math.round(size * 0.5)}"`) : icon(KIND_ICON[kind], Math.round(size * 0.45), 2.2);
  return `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: ${size}px; height: ${size}px; box-sizing: border-box; border-radius: 999px; background: ${bg}; color: ${fg}; border: 2px solid ${ctx.c('text.primary')}">${art}</span>`;
}
const bar = (ctx, [a, n]) => `<span aria-hidden="true" style="display: block; align-self: stretch; height: 4px; box-sizing: content-box; border-radius: 999px; background: ${ctx.c('progress.track')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : ''}"><span style="display: block; width: ${Math.round(100 * a / n)}%; height: 4px; border-radius: 999px; background: ${ctx.c('progress.fill')}"></span></span>`;
// BadgeTile 12.5: 104 wide, the name under the art; New is the strong StatusTag; a count in words beside a thin bar. One column at the largest text.
export function badgeTile(ctx, b, o = {}) {
  const [name, , , st, goal, cnt] = b;
  const col = `<span style="display: flex; flex-direction: column; gap: 4px; min-width: 0; ${ctx.ax ? 'flex: 1;' : 'align-items: center; text-align: center;'}">${st === 'new' ? tag(ctx, 'New', 'strong').replace('align-self: flex-start', ctx.ax ? 'align-self: flex-start' : 'align-self: center') : ''}<span style="${ty(ctx, 'footnote', { w: 700 })} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere">${esc(name)}</span>${cnt ? `<span style="${ty(ctx, 'caption', { tnum: true })} color: ${ctx.c('text.secondary')}">${cnt[0]} of ${cnt[1]}</span>${bar(ctx, cnt)}` : ''}${ctx.ax && (st === 'locked' || st === 'progress') ? `<span style="${ty(ctx, 'caption')} color: ${ctx.c('text.secondary')}">${esc(goal)}</span>` : ''}</span>`;
  return ann(ctx, o.an, `<button aria-label="${esc(badgeAria(b))}" style="display: flex; ${ctx.ax ? 'flex-direction: row; align-items: flex-start; gap: 16px; width: 100%;' : 'flex-direction: column; align-items: stretch; gap: 8px; width: 104px; min-height: 128px;'} box-sizing: border-box; padding: 12px 8px; border: 0; border-radius: 16px; height: 100%; background: ${o.pressed ? ctx.c('surface.sunken') : ctx.c('card.bg')}; ${ctx.hc ? `outline: 2px solid ${ctx.c('border')}; outline-offset: -2px;` : ''} cursor: pointer; text-align: left"><span style="display: flex; justify-content: center">${badgeArt(ctx, b, ctx.ax ? 64 : 72)}</span>${col}</button>`);
}
export const badgeGrid = (ctx, list, o = {}) => `<div role="list" style="display: flex; flex-wrap: wrap; gap: 12px; ${ctx.ax ? 'flex-direction: column;' : ''}">${list.map((b, i) => `<div role="listitem" style="display: flex; ${ctx.ax ? 'width: 100%;' : ''}">${badgeTile(ctx, b, { an: o.an?.[i] })}</div>`).join('')}</div>`;
export const progressBar = bar;

// Notes every Settings list shares (DS-03 16.5); a board overrides what differs.
export const SN = {
  'Role, label, state': 'Header title is a heading; Back is a button. Group titles are headings. A row that opens something is a button read label then value (“Timer, Standard, button”); a switch row is one switch read label, line and state (“Auto-advance, switch, off”); footers are read after their group (16.5).',
  'Focus and announcements': 'Focus starts on the header title. Where the screen has them: a switch announces its new state; a single-choice dialog takes focus on its checked option and returns it to its row (16.6).',
  'Haptics and sound': 'selection on every row and button that opens or changes something (DS-03 decision 15); a switch, slider or dialog option, where the screen has one, keeps the platform’s own and adds none (16.5). A screen’s primary, where it has one, takes tap and is named on its board. No sound.',
  'Motion': 'The platform’s own: the screen slides in; where the screen has them, a switch thumb slides and grows and a dialog fades and scales.',
  'Reduce Motion': 'The platform’s own (“Remove animations”): nothing to code.',
  'Reach and targets': 'Rows 56 dp (72 with a second line), the whole row is the target; switch 52 × 48 dp. Settings is visited rarely, so its rows may sit high. iPhone 390 × 844: inset grouped rows, 44 pt.',
  'Longer strings': 'Checked at 40% longer: labels, lines and footers wrap and rows grow from 56 or 72 dp; a trailing value wraps inside 60% of the row; at the largest text a switch, slider or trailing value moves under its label. Nothing truncates.',
  'Tokens and components': 'Native header 16.2 with Back; Material list items, switch and slider 16.5 (surface, surface.raised, bg, border, border.strong, brand, brand.contrast, surface.sunken, text.primary, text.secondary); single-choice dialog 16.6.',
};
export const SET_NOT = 'Loading, error and offline: settings live on the phone and sync later (ONB-08), so this screen always opens; a row that needs the network says so.';

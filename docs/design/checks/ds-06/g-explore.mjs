// DS-06 Explore parts: DS-03's QuizCard S and M, CategoryChip, CategoryCard, EmptyState and the native search,
// list item, sheet and segmented control, all from tokens.json through DS-04's lib.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyboard, board, tokens, ty, px, esc, icon, CAT_ICON, ann, button, statusTag, line, offlineBanner, errorState, appBar, tabBar, sheet, mascot, fan } from '../ds-04/lib.mjs';
import { skel } from '../ds-04/g-today.mjs';
export { ty, px, esc, ann, button, statusTag, line, offlineBanner, errorState, appBar, tabBar, sheet, skel };

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
export const xboard = (b) => board({ out: OUT, label: 'DS-06 explore', ...b });
export const fr = (id, label, v, screen) => ({ id, label, v, screen });

// The three domains DS-04's icon set lacks; same stroke style.
const EXTRA = { math: 'M5 7h6M8 4v6M14 7h5M5 14l5 5M10 14l-5 5M14 16h5M14 19h5', technology: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', entertainment: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4', filter: 'M4 6h16M7 12h10M10 18h4', list: 'M9 6h11M9 12h11M9 18h11M4.5 6v.1M4.5 12v.1M4.5 18v.1' };
export const ic = (n, s = 20, sw = 2) => EXTRA[n] ? `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"><path d="${EXTRA[n]}"/></svg>` : icon(n, s, sw);
// Long titles hyphenate (Android hyphenationFrequency normal) rather than break inside a word.
// shortcut: soft hyphens for the sample data's long words, as headless Chrome has no hyphenation dictionary; add words as boards need them.
const hyphenate = (t) => t.replace('Entertainment', 'Enter\u00ADtain\u00ADment').replace('Earthquakes', 'Earth\u00ADquakes');
const domIcon = (d) => CAT_ICON[d] ?? d;
const r4 = (s) => s.split(' ').map((n) => n + 'px').join(' ');
const CUT_M = r4('21 17 23 15'), CUT_S = r4('17 13 18 12');

// The eleven domains (spec §5) with sample quiz counts.
export const DOM = { science: ['Science', 24], math: ['Math & Logic', 12], technology: ['Technology', 15], food: ['Food & Cooking', 9], history: ['History', 31], geography: ['Geography', 28], arts: ['Arts & Literature', 14], words: ['Words & Language', 11], nature: ['Nature & Animals', 19], sports: ['Sports', 17], entertainment: ['Entertainment', 22] };
export const quizzes = (n) => `${n} ${n === 1 ? 'quiz' : 'quizzes'}`;
const q = (t, d, topic, n, min, diff, types) => ({ t, d, topic, n, min, diff, types });
export const Q = {
  solar: q('The Solar System', 'science', 'Space', 8, 3, 'Medium', ['Multiple choice', 'True or false', 'Picture choice']),
  volcano: q('Volcanoes and Earthquakes', 'science', 'Earth science', 8, 2, 'Easy', ['Multiple choice', 'Put in order']),
  moon: q('Moon Landings', 'science', 'Space', 6, 2, 'Easy', ['Multiple choice', 'True or false']),
  planets: q('Planets by Size', 'science', 'Space', 5, 1, 'Medium', ['Put in order']),
  stars: q('Stars and Galaxies', 'science', 'Space', 10, 4, 'Hard', ['Multiple choice', 'Type the answer']),
  capitals: q('World Capitals', 'geography', 'Capitals', 8, 3, 'Easy', ['Multiple choice', 'Type the answer']),
  baking: q('Baking Basics', 'food', 'Baking', 8, 3, 'Hard', ['Multiple choice', 'Picture choice']),
  rome: q('Ancient Rome', 'history', 'Ancient world', 8, 3, 'Medium', ['Multiple choice', 'Put in order']),
  cats: q('Big Cats', 'nature', 'Mammals', 5, 1, 'Easy', ['Picture choice', 'True or false']),
  olympics: q('Olympic Firsts', 'sports', 'Olympics', 8, 3, 'Medium', ['Multiple choice']),
  scores: q('Film Scores', 'entertainment', 'Film', 6, 2, 'Medium', ['Multiple choice']),
  primes: q('Prime Numbers', 'math', 'Numbers', 5, 2, 'Hard', ['Type the answer']),
  web: q('How the Internet Works', 'technology', 'The internet', 8, 3, 'Medium', ['Multiple choice', 'True or false']),
};
export const meta = (x) => `${DOM[x.d][0]} · ${x.n} questions · ${x.diff}`;
const about = (m) => `about ${m} minute${m === 1 ? '' : 's'}`;
const stateWords = (x, st) => st === 'progress' ? `In progress, 3 of ${x.n} answered.` : st === 'completed' ? `Completed, ${x.n - 2} of ${x.n} correct.` : 'New.';
export const quizLabel = (x, st = 'new') => `${x.t}, ${DOM[x.d][0]}, ${x.n} questions, ${x.diff}. ${stateWords(x, st)}`;
// A shelf tile's label says what the tile shows: title, domain, duration, state.
const tileLabel = (x, st) => `${x.t}, ${DOM[x.d][0]}, ${about(x.min)}. ${stateWords(x, st)}`;

export const swatch = (ctx, d, s = 48) => `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: ${s}px; height: ${s}px; box-sizing: border-box; border-radius: ${CUT_S}; background: ${ctx.cat(d, 'fill')}; color: ${ctx.cat(d, 'onFill')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : ''}">${ic(domIcon(d), Math.round(s / 2))}</span>`;
export const progressBar = (ctx, f) => `<span aria-hidden="true" style="display: block; align-self: stretch; height: 4px; border-radius: 999px; background: ${ctx.c('progress.track')}; ${ctx.hc ? `outline: 2px solid ${ctx.c('border.strong')};` : ''}"><span style="display: block; width: ${Math.round(f * 100)}%; height: 4px; border-radius: 999px; background: ${ctx.c('progress.fill')}"></span></span>`;
const tick = (ctx) => `<span aria-hidden="true" style="flex: none; display: inline-flex; align-items: center; justify-content: center; width: ${px(ctx, 20)}px; height: ${px(ctx, 20)}px; border-radius: 999px; background: ${ctx.c('brand')}; color: ${ctx.c('brand.contrast')}">${icon('check', px(ctx, 14), 3)}</span>`;
function stateBlock(ctx, x, st) {
  const meta = ctx.c('card.meta');
  if (st === 'progress') return `${statusTag(ctx, 'In progress')}<span style="${ty(ctx, 'footnote', { w: 600, tnum: true })} color: ${meta}">3 of ${x.n} answered</span>${progressBar(ctx, 3 / x.n)}`;
  if (st === 'completed') return `<span style="display: flex; align-items: center; gap: 6px; ${ty(ctx, 'footnote', { w: 600, tnum: true })} color: ${ctx.c('card.title')}">${tick(ctx)}${x.n - 2} of ${x.n} correct</span>`;
  return statusTag(ctx, 'New', { kind: 'strong', icon: 'star', on: ctx.c('text.inverse') });
}
const cardEdge = (ctx) => ctx.hc ? `border: 2px solid ${ctx.c('card.border')};` : 'border: 0;';
// QuizCard S (DS-03 10.3): one button per row.
export function quizS(ctx, x, st = 'new', o = {}) {
  return ann(ctx, o.an, `<button aria-label="${esc((o.tile ? tileLabel : quizLabel)(x, st))}" style="display: flex; align-items: ${ctx.ax ? 'flex-start' : 'center'}; gap: 12px; width: 100%; min-height: 64px; box-sizing: border-box; padding: 12px 12px 12px 12px; ${cardEdge(ctx)} border-radius: 16px; background: ${ctx.c('card.bg')}; color: ${ctx.c('card.title')}; text-align: left; font: inherit; cursor: pointer">${swatch(ctx, x.d, ctx.ax ? 40 : 48)}<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px"><span style="${ty(ctx, 'headline')} overflow-wrap: anywhere; hyphens: manual">${hyphenate(esc(x.t))}</span><span style="${ty(ctx, 'footnote')} color: ${ctx.c('card.meta')}; overflow-wrap: anywhere">${esc(o.tile ? `${DOM[x.d][0]} · ${about(x.min)}` : meta(x))}</span>${o.noState ? '' : stateBlock(ctx, x, st)}</span></button>`);
}
// QuizCard M (DS-03 10.4): a shelf tile.
export function quizM(ctx, x, st = 'new', w = 164) {
  return `<button aria-label="${esc(tileLabel(x, st))}" style="flex: none; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: ${w}px; min-height: 150px; box-sizing: border-box; padding: 12px; ${cardEdge(ctx)} border-radius: 16px; background: ${ctx.c('card.bg')}; color: ${ctx.c('card.title')}; text-align: left; font: inherit; cursor: pointer">${swatch(ctx, x.d, 40)}<span style="${ty(ctx, 'headline')} overflow-wrap: anywhere; hyphens: manual">${hyphenate(esc(x.t))}</span><span style="${ty(ctx, 'footnote')} color: ${ctx.c('card.meta')}">${esc(DOM[x.d][0])} · ${esc(about(x.min))}</span>${stateBlock(ctx, x, st)}</button>`;
}
// A sideways row: what fits, then one item cut at the screen edge. The cut item is hidden from the layout probe:
// on the device it is the next item of the same row, read in its turn.
export function sideways(ctx, items, o = {}) {
  let x = 16, shown = [], peek = '';
  for (const it of items) { if (x + it.w <= 412 - 8) { shown.push(it.html); x += it.w + (o.gap ?? 12); } else { peek = it.html; break; } }
  return `<div ${o.attrs ?? ''} style="display: flex; gap: ${o.gap ?? 12}px; margin: 0 -16px 0 0; overflow: hidden; align-items: stretch">${shown.join('')}${peek ? `<div aria-hidden="true" style="flex: none; display: flex">${peek}</div>` : ''}</div>`;
}
// CategoryChip (DS-03 11.1, 11.2). dom: a domain, or none for the neutral variant ("All" and the filter chips, G1).
export function chip(ctx, label, o = {}) {
  const d = o.dom, sel = !!o.sel;
  const bg = d ? ctx.c(sel ? 'chip.selected.bg' : 'chip.default.bg', d) : sel ? ctx.c('brand') : ctx.c('surface.sunken');
  const fg = d ? ctx.c(sel ? 'chip.selected.text' : 'chip.default.text', d) : sel ? ctx.c('brand.contrast') : ctx.c('text.primary');
  const lead = sel ? `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 999px; background: ${ctx.c('brand')}; color: ${ctx.c('brand.contrast')}; ${d ? '' : `outline: 2px solid ${ctx.c('brand.contrast')};`}">${icon('check', 14, 3)}</span>`
    : d ? `<span aria-hidden="true" style="display: flex; color: ${ctx.c('chip.default.icon', d)}">${ic(domIcon(d), 20)}</span>` : '';
  const edge = sel && d ? `border: 3px solid ${ctx.c('brand')};` : ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : 'border: 0;';
  return `<button aria-pressed="${sel}"${o.disabled ? ' disabled' : ''} style="flex: none; display: inline-flex; align-items: center; gap: 8px; min-height: 48px; min-width: 48px; max-width: 100%; box-sizing: border-box; padding: 0 ${lead ? 16 : 20}px 0 ${lead ? 12 : 20}px; ${edge} border-radius: ${ctx.ax ? 24 : 999}px; background: ${bg}; color: ${fg}; ${ty(ctx, 'headline')} cursor: pointer; ${o.disabled ? 'opacity: 0.5;' : ''}">${lead}<span style="overflow-wrap: anywhere">${esc(label)}</span></button>`;
}
const HS = tokens.type.scale.headline, chipFont = (ctx) => ctx.ax ? Math.max(HS.ax5, 2 * HS.size) : HS.size;
const chipW = (ctx, label, lead) => Math.round((lead ? 64 : 40) + label.length * chipFont(ctx) * 0.6);
// The single-select filter row (DS-03 11.2): All, then the domains; picked: a domain slug or null.
export function filterRow(ctx, picked, doms = ['science', 'history', 'geography', 'arts', 'nature', 'sports'], o = {}) {
  const items = [{ html: chip(ctx, 'All', { sel: !picked }), w: chipW(ctx, 'All', !picked) }, ...doms.map((d) => ({ html: chip(ctx, DOM[d][0], { dom: d, sel: picked === d }), w: chipW(ctx, DOM[d][0], true) }))];
  const shown = picked && ctx.ax ? items.filter((it, i) => i > 0) : items; // at the largest text "All" scrolls off the start once a domain is picked
  return ann(ctx, o.an, sideways(ctx, shown, { gap: 8, attrs: `role="group" aria-label="${esc(o.label ?? 'Filter by category')}"` }));
}
// CategoryCard (DS-03 11.3, 11.4).
export function catCard(ctx, d, o = {}) {
  const [name, n] = DOM[d];
  return `<button aria-label="${esc(`${name}, ${quizzes(n)}`)}" style="display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 12px; min-height: ${ctx.ax ? 0 : 148}px; box-sizing: border-box; padding: 16px; border-radius: ${CUT_M}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : 'border: 0;'} background: ${ctx.cat(d, 'fill')}; color: ${ctx.cat(d, 'onFill')}; text-align: left; font: inherit; cursor: pointer">${ic(domIcon(d), 36, 1.8)}<span style="display: flex; flex-direction: column; gap: 2px"><span style="${ty(ctx, 'title3')} overflow-wrap: anywhere; hyphens: manual">${hyphenate(esc(name))}</span><span style="${ty(ctx, 'footnote', { w: 600, tnum: true })}">${quizzes(n)}</span></span></button>`;
}
export const grid = (ctx, doms, o = {}) => ann(ctx, o.an, `<div style="display: grid; grid-template-columns: ${ctx.ax ? '1fr' : '1fr 1fr'}; gap: 12px">${doms.map((d) => catCard(ctx, d)).join('')}</div>`);

// Native parts (Material). Header search bar at rest (16.7).
export const searchBar = (ctx, o = {}) => `<div style="flex: none; padding: 4px 16px 8px">${ann(ctx, o.an, `<button aria-label="Search quizzes and topics" style="display: flex; align-items: center; gap: 16px; width: 100%; min-height: 56px; box-sizing: border-box; padding: 8px 16px; border: ${ctx.hc ? `2px solid ${ctx.c('border.strong')}` : '0'}; border-radius: 28px; background: ${ctx.c('surface.sunken')}; color: ${ctx.c('text.secondary')}; text-align: left; cursor: pointer">${icon('search', 24)}<span style="${ty(ctx, 'body', { native: true, chrome: true })} overflow-wrap: anywhere">Search quizzes and topics</span></button>`)}</div>`;
// The search view's field (16.7): up, the query, clear.
export function searchField(ctx, query, o = {}) {
  const fg = ctx.c('text.primary');
  const btn = (label, n) => `<button aria-label="${label}" style="flex: none; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; color: ${fg}; cursor: pointer">${icon(n, 24)}</button>`;
  return `<header style="flex: none; display: flex; align-items: center; gap: 4px; min-height: 72px; padding: 4px 4px 4px 4px; background: ${ctx.c('surface.raised')}; border-bottom: ${ctx.hc ? 2 : 1}px solid ${ctx.c(ctx.hc ? 'border.strong' : 'border')}; color: ${fg}">${ann(ctx, o.an, btn('Back', 'back').replace('flex: none;', 'flex: none; margin-left: -12px;'), 'margin-left: 12px')}${ann(ctx, o.an ? o.an + 1 : 0, `<span role="searchbox" aria-label="Search quizzes and topics" style="display: flex; align-items: center; min-height: 48px; ${ty(ctx, 'body', { native: true, chrome: true })} color: ${query ? fg : ctx.c('text.secondary')}; overflow-wrap: anywhere">${query ? esc(query) : ''}${o.caret !== false ? `<span aria-hidden="true" style="display: inline-block; width: 2px; height: 22px; margin: 0 1px; background: ${ctx.c('brand')}"></span>` : ''}${query ? '' : 'Search quizzes and topics'}</span>`, 'flex: 1; min-width: 0')}${query ? btn('Clear text', 'x') : ''}</header>`;
}
// Material list item (G2): topics, recent searches, suggestions. Content, so it scales uncapped.
export function listItem(ctx, o) {
  const dim = o.dim ? ctx.c('text.secondary') : ctx.c('text.primary');
  const lead = o.dom ? swatch(ctx, o.dom, 40) : o.lead ? `<span aria-hidden="true" style="flex: none; display: flex; width: 40px; justify-content: center; color: ${ctx.c('text.secondary')}">${ic(o.lead, 24)}</span>` : '';
  const trail = o.remove ? `<button aria-label="Remove ${esc(o.title)}" style="flex: none; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; margin-right: -12px; border: 0; background: transparent; color: ${ctx.c('text.secondary')}; cursor: pointer">${icon('x', 20)}</button>` : '';
  const row = `<span style="flex: 1; min-width: 0; display: flex; flex-direction: column"><span style="${ty(ctx, 'body', { native: true })} color: ${dim}; overflow-wrap: anywhere">${o.html ?? esc(o.title)}</span>${o.sub ? `<span style="${ty(ctx, 'footnote', { native: true, tnum: true })} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(o.sub)}</span>` : ''}</span>`;
  const label = (o.aria ?? [o.title, o.sub].filter(Boolean).join(', ')).replaceAll(' · ', ', '); // a screen reader reads the dot aloud
  return ann(ctx, o.an, o.remove ? `<div style="display: flex; align-items: center; gap: 16px; min-height: ${o.sub ? 72 : 56}px; margin: 0 -16px; padding: 4px 16px; box-sizing: border-box"><a href="#" aria-label="${esc(label)}" style="flex: 1; min-width: 0; display: flex; align-items: center; gap: 16px; min-height: 48px; text-decoration: none">${lead}${row}</a>${trail}</div>`
    : `<a href="#" aria-label="${esc(label)}" style="display: flex; align-items: center; gap: 16px; min-height: ${o.sub ? 72 : 56}px; margin: 0 -16px; padding: 8px 24px 8px 16px; box-sizing: border-box; text-decoration: none">${lead}${row}${trail}</a>`);
}
export const heading = (ctx, t, o = {}) => ann(ctx, o.an, `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px"><h2 style="margin: 0; ${ty(ctx, 'headline', { w: 700 })} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere; min-width: 0">${esc(t)}</h2>${o.more ? button(ctx, o.more, { variant: 'tertiary', start: true, attrs: ` aria-label="${esc(o.moreAria ?? o.more)}"` }).replace('margin-left: -8px;', 'margin-right: -8px; flex: none;') : ''}</div>`);
export const say = (ctx, t, o = {}) => line(ctx, o.tok ?? 'callout', esc(t), { color: ctx.c(o.color ?? 'text.secondary'), w: o.w });
// EmptyState (DS-03 13.8): the mascot, a title, one line and one primary action.
export function emptyState(ctx, o) {
  const tight = ctx.ax && o.tight; // largest text: no mascot and the action before the line, so it stays on the first screen
  const body = ann(ctx, o.an?.[1], `<p style="margin: 0; ${ty(ctx, 'body')} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(o.body)}</p>`);
  const act = o.action ? ann(ctx, o.an?.[2], button(ctx, o.action, { size: 'M', icon: o.icon }), 'align-self: stretch') : '';
  return `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center; padding: 16px 8px">${tight ? '' : mascot(ctx.ax ? 64 : 96, ctx.c('brand'), ctx.c('brand.contrast'), o.pose ?? 'idle')}${ann(ctx, o.an?.[0], `<h2 style="margin: 0; ${ty(ctx, 'title3')} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere">${esc(o.title)}</h2>`)}${tight ? act + body : body + act}${o.after ?? ''}</div>`;
}
// The cover band: the quiz's cover is null at MVP (ADR 0114 d4), so the category paper stands in (CT-05).
export const coverBand = (ctx, d) => `<div aria-hidden="true" style="flex: none; position: relative; display: flex; align-items: center; justify-content: space-between; height: ${ctx.ax ? 120 : 152}px; box-sizing: border-box; padding: 0 24px; border-radius: ${CUT_M}; background: ${ctx.cat(d, 'fill')}; color: ${ctx.cat(d, 'onFill')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : ''} overflow: hidden">${ic(domIcon(d), ctx.ax ? 56 : 72, 1.6)}${ctx.ax ? '' : fan(ctx, [d, d, d, d, d], 150, ctx.cat(d, 'onFill'))}</div>`;
// Material segmented button (16.6); radio rows at the largest text.
export function segmented(ctx, opts, sel, o = {}) {
  if (ctx.ax) return ann(ctx, o.an, `<div role="radiogroup" aria-label="${esc(o.label)}" style="display: flex; flex-direction: column">${opts.map((t, i) => `<label style="display: flex; align-items: center; gap: 16px; min-height: 56px; ${ty(ctx, 'body', { native: true, w: i === sel ? 700 : 400 })} color: ${ctx.c('text.primary')}"><span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 999px; border: 2px solid ${ctx.c(i === sel ? 'brand' : 'border.strong')}">${i === sel ? `<span style="width: 10px; height: 10px; border-radius: 999px; background: ${ctx.c('brand')}"></span>` : ''}</span><span style="overflow-wrap: anywhere; min-width: 0">${esc(t)}</span></label>`).join('')}</div>`);
  return ann(ctx, o.an, `<div role="radiogroup" aria-label="${esc(o.label)}" style="display: flex; min-height: 48px; align-items: center"><div style="flex: 1; display: flex; height: 40px; border: 1px solid ${ctx.c('border.strong')}; border-radius: 20px; overflow: hidden">${opts.map((t, i) => `<span role="radio" aria-checked="${i === sel}" style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; ${i ? `border-left: 1px solid ${ctx.c('border.strong')};` : ''} background: ${i === sel ? ctx.c('surface.sunken') : 'transparent'}; color: ${ctx.c('text.primary')}; ${ty(ctx, 'footnote', { native: true, chrome: true, w: i === sel ? 700 : 500 })}">${i === sel ? icon('check', 18, 2.4) : ''}${esc(t)}</span>`).join('')}</div></div>`);
}
export const menuBtn = (ctx, label = 'More options') => `<button aria-label="${label}" style="flex: none; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer">${icon('dots', 24)}</button>`;
// A screen with a body taller than one screen: the frame shows its first screenful (DS-04's `scrolling`).
export const scrollBody = (ctx, items, extra = {}) => ({ body: `<div style="flex: none; display: flex; flex-direction: column; gap: 12px">${items.join('')}</div>`, bodyStyle: `overflow: hidden;${ctx.ax ? ' max-height: 1900px;' : ''}" data-scrolls="1`, ...extra });
export const LEGEND_FORMS = '“1 quiz” / “24 quizzes”, “1 question” / “8 questions”, “about 1 minute” / “about 3 minutes”, “Show 1 quiz” / “Show 12 quizzes”: Intl plural rules (L10N-09).';

// ---------- conditions (DS-03 13.5, 13.7, 13.9): loading, slow, error, offline with and without a saved copy ----------
export const loading = (ctx, blocks, o = {}) => `<div role="progressbar" aria-label="${o.slow ? 'Still loading' : 'Loading'}" aria-busy="true" style="flex: none; display: flex; flex-direction: column; gap: 12px">${o.msg ? blocks.replace('<!--msg-->', o.msg) : blocks}</div>`;
export const skRow = (ctx) => skel(ctx, ctx.ax ? 200 : 96, 16);
export const skLine = (ctx, w = '40%') => skel(ctx, px(ctx, 22), 8, w);
export const skChips = (ctx) => `<div style="display: flex; gap: 8px">${[64, 110, 100, 90].map((w) => skel(ctx, 48, 24, w + 'px')).join('')}</div>`;
export const slowMsg = (ctx, six) => six ? `${ann(ctx, 3, say(ctx, 'Still loading. Check your connection.', { color: 'text.primary' }))}${ann(ctx, 4, button(ctx, 'Try again', { variant: 'tertiary', start: true }))}` : ann(ctx, 3, say(ctx, 'Loading…', { color: 'text.primary' }));
const stopped = (ctx, o) => emptyState(ctx, { pose: 'sad', title: o.title, body: o.body, action: o.action, icon: o.icon, an: [2, 3, 4] });
const COND_NOTES = (o) => ({
  loading: { 'Reading order': ['Header', '“Loading”, progress indicator, busy', o.tabs ? 'Tabs' : 'Nothing else'], 'Role, label, state': 'One progress indicator labelled “Loading”, busy; the blocks are hidden from the screen reader (13.7).', 'Focus and announcements': 'Focus stays on the header. When content lands it cross-fades in and focus stays where it was.', 'Haptics and sound': 'None.', 'Motion': 'Blocks pulse in opacity 0.6 to 1 and back (slow each way), one of the few loops (rule 3.6); content replaces them with a cross-fade (fast).', 'Reduce Motion': 'Static blocks at full opacity; content fades in over 150 ms.', 'Taps': 'None until content lands; Back works.', 'Reach and targets': 'Blocks take the shape and height of what is coming, so nothing jumps (EXP-05).', 'Copy forms': '“Loading” (screen reader only).', 'Tokens and components': 'Skeleton 13.7: skeleton.bg; border.strong edge in high contrast.' },
  slow: { 'Reading order': ['Header', '“Loading”, then at 6 s “Still loading”, progress indicator', 'The line: “Loading…”, then “Still loading. Check your connection.”', '“Try again”, button (from 6 s)'], 'Role, label, state': 'As loading; the line is visible text. At 10 s, the request timeout, the error row takes over.', 'Focus and announcements': '“Still loading. Check your connection.” is announced politely, once, at 6 s; focus does not move.', 'Haptics and sound': '<b>selection</b> on the tertiary Try again (proposed, DS-03 13.1).', 'Motion': 'As loading; the line appears without motion.', 'Reduce Motion': 'As loading.', 'Taps': 'Try again: 1, restarts the request.', 'Reach and targets': 'Try again 48 dp, under the first block.', 'Copy forms': '“Loading…”, “Still loading. Check your connection.”, “Try again”.', 'Tokens and components': 'Skeleton 13.7, Button tertiary (button.tertiary.text), text.primary.' },
  error: { 'Reading order': ['Header', `“${o.errTitle}”, heading`, `“${o.errBody}”`, '“Try again”, button'], 'Role, label, state': 'The title is a heading; the mascot is decorative.', 'Focus and announcements': 'Focus moves to the title when the error replaces the skeleton.', 'Haptics and sound': '<b>tap</b> on the primary Try again.', 'Motion': 'Cross-fades in over the skeleton (fast). Try again shows its loading spinner in place.', 'Reduce Motion': 'Fades in over 150 ms.', 'Taps': 'Try again: 1.', 'Reach and targets': 'Try again 48 dp, full width, in the lower half (rule 1.6).', 'Copy forms': `“${o.errTitle}” / “${o.errBody}”: says what happened and what to do; no code, no blame.`, 'Tokens and components': 'ErrorState 13.9 with a primary M button: text.primary, text.secondary, button.primary.*.' },
  offline: { 'Reading order': ['Header', `“${o.banner}”, status`, 'The saved content, as the default state', ...(o.offlineEnd ? [o.offlineEnd] : [])], 'Role, label, state': 'The banner is a status region; the content keeps its own roles.', 'Focus and announcements': 'The banner is announced politely once when the connection drops; focus does not move. When the connection returns the banner goes and the page refreshes in place.', 'Haptics and sound': 'As the default state.', 'Motion': 'The banner slides down from under the header (base); content does not move under the thumb.', 'Reduce Motion': 'The banner appears without sliding.', 'Taps': 'As the default state for anything saved; anything that needs the server says so where it is (OFF-06: the banner never blocks).', 'Reach and targets': 'As the default state.', 'Copy forms': `“${o.banner}”; at the largest text “Offline”.`, 'Tokens and components': 'OfflineBanner 13.5: banner.offline.bg, banner.offline.text.' },
  offlineEmpty: { 'Reading order': ['Header', '“You’re offline”, status', `“${o.noneTitle}”, heading`, `“${o.noneBody}”`, '“Go to Today”, button'], 'Role, label, state': 'The title is a heading; the mascot is decorative.', 'Focus and announcements': 'Focus moves to the title. When the connection returns the page loads by itself; no tap needed.', 'Haptics and sound': '<b>tap</b> on Go to Today.', 'Motion': 'Fades in (base).', 'Reduce Motion': 'Fades in over 150 ms.', 'Taps': 'Go to Today: 1, where the prefetched dailies play offline (OFF-01).', 'Reach and targets': 'The button 48 dp, full width, lower half.', 'Copy forms': `“${o.noneTitle}” / “${o.noneBody}”.`, 'Tokens and components': 'OfflineBanner 13.5, EmptyState 13.8 (brand, brand.contrast mascot; title3; body).' },
});
// o: { n, start, screen, shell(ctx, items, extra), blocks(ctx), cached(ctx) -> items, what, errTitle, errBody, banner, noneTitle, noneBody, kinds, tabs, cachedAX }
export function conditions(o) {
  const N = COND_NOTES(o), rows = []; let k = o.start;
  const kinds = o.kinds ?? ['loading', 'slow', 'error', 'offline', 'offlineEmpty'];
  const ld = (ctx, msg) => o.shell(ctx, [loading(ctx, o.blocks(ctx), { msg, slow: !!msg })]);
  const machine = (state) => ({ screen: o.screen, state });
  for (const kind of kinds) {
    const id = `${o.n}.${k++}`;
    if (kind === 'loading') rows.push({ id, title: 'Loading', variants: 'L D', screen: (ctx) => ld(ctx), machine: machine('loading'), notes: N.loading, desc: `Skeleton blocks in the shape of ${o.what}, so the page does not jump when it lands (13.7, EXP-05).` });
    if (kind === 'slow') { const s3 = (ctx) => ld(ctx, slowMsg(ctx, false)), s6 = (ctx) => ld(ctx, slowMsg(ctx, true));
      rows.push({ id, title: 'Slow: after 3 s and after 6 s', frames: [fr(`${id}a`, 'Light · 3 s', 'L', s3), fr(`${id}b`, 'Dark · 3 s', 'D', s3), fr(`${id}c`, 'Light · 6 s', 'L', s6), fr(`${id}d`, 'Dark · 6 s', 'D', s6)], machine: machine('slow'), notes: N.slow, desc: 'After 3 s a line under the first block says “Loading…”; after 6 s it says what to do and offers Try again; at 10 s the error row takes over (13.7).' }); }
    if (kind === 'error') rows.push({ id, title: 'Error', variants: 'L D', screen: (ctx) => o.shell(ctx, [stopped(ctx, { title: o.errTitle, body: o.errBody, action: 'Try again', icon: 'reload' })], { flex: true }), machine: machine('error'), notes: N.error, desc: 'The request failed or timed out at 10 s. ErrorState says what happened and what to do; Try again repeats the request.' });
    if (kind === 'offline') rows.push({ id, title: 'Offline, with the saved copy', variants: o.cachedAX === false ? 'L D' : 'L D AX', screen: (ctx) => o.shell(ctx, o.cached(ctx), { banner: offlineBanner(ctx, o.banner) }), machine: machine('offline'), notes: N.offline, desc: `The connection dropped after ${o.what} last loaded: the saved copy stays on screen under the OfflineBanner (OFF-07); nothing that needs the server is taken away without saying why.` });
    if (kind === 'offlineEmpty') rows.push({ id, title: 'Offline, nothing saved', variants: 'L D', screen: (ctx) => o.shell(ctx, [stopped(ctx, { title: o.noneTitle, body: o.noneBody, action: 'Go to Today', icon: 'calendar' })], { banner: offlineBanner(ctx, 'You’re offline'), flex: true }), machine: machine('offline'), notes: N.offlineEmpty, desc: `Opened offline with nothing saved for ${o.what}. It says what works offline and goes there in one tap.` });
  }
  return rows;
}
// A screen builder: header (and the offline banner under it), a body that scrolls or a body that fills, optional tabs.
export const shellOf = (topFn, o = {}) => (ctx, items, extra = {}) => ({ top: topFn(ctx) + (extra.banner ?? ''), ...(o.tabs ? { bottom: tabBar(ctx, 'Explore'), barBg: ctx.c('surface') } : {}), ...(extra.flex ? { body: items.join('') } : scrollBody(ctx, items, extra.full ? { bodyStyle: 'overflow: hidden" data-scrolls="1' } : {})), ...(extra.pinned ? { pinned: extra.pinned } : {}), ...(extra.layer ? { layer: extra.layer } : {}) });
// A shelf of a collection: M tiles sideways; at the largest text three S rows, then "See all" (plan q18).
// At the largest text a shelf becomes rows that keep the tile's line (domain and duration).
export const shelf = (ctx, title, list, an) => ctx.ax
  ? [heading(ctx, title, { an }), ...list.slice(0, 3).map(([x, st]) => quizS(ctx, x, st, { tile: true })), button(ctx, 'See all', { variant: 'tertiary', start: true, attrs: ` aria-label="See all, ${esc(title)}"` })]
  : [heading(ctx, title, { more: 'See all', moreAria: `See all, ${title}`, an }), sideways(ctx, list.map(([x, st]) => ({ html: quizM(ctx, x, st), w: 164 })))];
export const ALL = ['science', 'history', 'geography', 'math', 'technology', 'food', 'arts', 'words', 'nature', 'sports', 'entertainment'];
export const NEW = [[Q.solar, 'new'], [Q.rome, 'progress'], [Q.capitals, 'completed'], [Q.baking, 'new']];
export const FIVE = [[Q.cats, 'new'], [Q.planets, 'completed'], [Q.primes, 'completed'], [Q.scores, 'new']];
export const TREND = [[Q.olympics, 'new'], [Q.web, 'new'], [Q.volcano, 'new'], [Q.moon, 'progress']];
export const exploreShell = shellOf((ctx) => appBar(ctx, 'Explore', { an: 1 }) + searchBar(ctx, { an: 2 }), { tabs: true });
export const homeItems = (ctx) => [filterRow(ctx, null, ALL, { an: 3 }), ...shelf(ctx, 'New this week', NEW, 4), ...shelf(ctx, '5-minute quizzes', FIVE), ...shelf(ctx, 'Trending', TREND), heading(ctx, 'Browse by category', { an: 5 }), grid(ctx, ALL)];
export const backBar = (title, o = {}) => (ctx) => appBar(ctx, title, { back: true, an: 1, sub: o.sub, trail: o.trail?.(ctx) });
export const listShell = (title, o) => shellOf(backBar(title, o), { tabs: true }); // Explore's stack keeps the tab bar (§8.3)
// Notes shared by every list of quizzes (boards 3 to 6, 8).
export const LIST_NOTES = {
  'Haptics and sound': '<b>selection</b> on a row tap and a chip toggle; <b>tap</b> on a primary button. No sound.',
  'Motion': 'Rows press with scale 0.98 and a 12% veil (instant); a row pushes quiz detail with the native stack transition.',
  'Reduce Motion': 'No scale: the veil alone; pushes use the system cross-fade.',
  'Reach and targets': 'QuizCard S rows full width, at least 64 dp high, 12 dp apart; list items 56 or 72 dp; Back 48 dp.',
};
export const skList = (ctx, n = 5) => `${skLine(ctx, '50%')}<!--msg-->${Array(n).fill(0).map(() => skRow(ctx)).join('')}`;
// The search view's keyboard shows the Search action (imeAction search), not Done.
export const searchKeyboard = (ctx) => keyboard(ctx).replace('>Done</span>', `>${icon('search', 22)}</span>`);
export const searchShell = (q, o = {}) => shellOf((ctx) => searchField(ctx, q, { an: 1, caret: o.caret }), { tabs: o.tabs });
export const mark = (t, m) => esc(t).replace(new RegExp(`(${m})`, 'i'), '<b>$1</b>');
export const RECENT = ['volcanoes', 'world capitals', 'baking', 'ancient rome'];
// Quiz detail (PLAY-01): the top bar is Back and the menu only; the title is the page's heading.
export const detailTop = (ctx, o = {}) => `<header style="flex: none; display: flex; align-items: center; justify-content: space-between; min-height: 64px; padding: 0 8px 0 4px">${ann(ctx, 1, `<button aria-label="Back" style="margin-left: -12px; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer">${icon('back', 24)}</button>`, 'margin-left: 12px')}${o.menu === false ? '' : menuBtn(ctx)}</header>`;
export const detailShell = shellOf(detailTop);
const fact = (ctx, n, t) => `<li style="display: flex; align-items: flex-start; gap: 12px; ${ty(ctx, 'callout', { tnum: true })} color: ${ctx.c('text.primary')}"><span aria-hidden="true" style="flex: none; display: flex; align-items: center; height: ${px(ctx, tokens.type.scale.callout.line)}px; color: ${ctx.c('text.secondary')}">${ic(n, px(ctx, 20, true))}</span><span style="min-width: 0; overflow-wrap: anywhere">${esc(t)}</span></li>`;
export function detailItems(ctx, x, st = 'new', o = {}) {
  const desc = o.desc ?? 'Eight planets, one star and a lot of empty space. How well do you know them?';
  const status = st === 'progress' ? `<div style="display: flex; flex-direction: column; gap: 6px">${statusTag(ctx, 'In progress')}<span style="${ty(ctx, 'callout', { w: 600, tnum: true })}">3 of 8 answered · open until you finish</span>${progressBar(ctx, 3 / 8)}</div>`
    : st === 'completed' ? `<span style="display: flex; align-items: center; gap: 8px; ${ty(ctx, 'callout', { w: 600, tnum: true })}">${tick(ctx)}You got 6 of 8 correct</span>` : '';
  return [coverBand(ctx, x.d), ann(ctx, 2, line(ctx, 'callout', `${esc(DOM[x.d][0])} · ${esc(x.topic)}`, { w: 600, color: ctx.c('text.secondary'), icon: domIcon(x.d) in EXTRA ? undefined : domIcon(x.d) })),
    ann(ctx, 3, `<h1 style="margin: 0; ${ty(ctx, 'title1')} overflow-wrap: anywhere">${esc(x.t)}</h1>`), ann(ctx, 4, `<p style="margin: 0; ${ty(ctx, 'body')} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(desc)}</p>`),
    ann(ctx, 5, `<ul aria-label="About this quiz" style="margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px">${fact(ctx, 'list', `${x.n} questions`)}${fact(ctx, 'clock', `About ${x.min} minute${x.min === 1 ? '' : 's'}`)}${fact(ctx, 'bolt', x.diff)}${fact(ctx, 'grip', x.types.join(', '))}</ul>`),
    ...(status ? [ann(ctx, 6, status)] : [])];
}
export const MODES = ['Standard', 'Relaxed'];
// At accessibility text sizes the timer setting defaults to Untimed (ADR 0115): no clock, the same scoring.
export const modeLine = (ctx, i = 0) => say(ctx, i ? 'No timer and no speed bonus. Full XP.' : ctx.ax ? 'No clock at this text size. Faster correct answers still earn bonus points.' : 'Timed. Faster correct answers earn bonus points.', { tok: 'footnote' });
// The sheet at its tallest: the title row stays, the middle scrolls, the foot (the primary) stays pinned.
export function pinSheet(ctx, title, head, mid, foot) {
  // At the largest text the sheet rises higher and fades its scroll area, so the next group peeks out below the cut.
  const fade = ctx.ax ? ' -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 40px), rgba(0, 0, 0, 0.25));' : '';
  const s = sheet(ctx, title, `${head}<div data-scrolls="1" style="flex: 1; min-height: 0; overflow: hidden; display: flex; flex-direction: column; gap: 12px;${fade}">${mid}</div>${foot}`);
  const out = s.replace('gap: 12px; padding: 0 16px 24px;', `gap: 12px; max-height: calc(100% - ${ctx.ax ? 16 : 64}px); box-sizing: border-box; padding: 0 16px 24px;`);
  if (out === s) throw new Error('pinSheet: DS-04’s sheet markup changed'); // DS-04's lib can't be edited, so fail loudly
  return out;
}

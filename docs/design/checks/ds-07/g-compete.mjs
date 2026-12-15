// DS-07 part A helpers: Compete, the challenge flow, report and block. Built on DS-04's lib (not copied, not edited).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { board, ty, px, esc, icon, mascot, button, appBar, ann, tabBar, toast, alertDialog, textField, keyboard, offlineBanner, cells } from '../ds-04/lib.mjs';
import { skel, sectionTitle } from '../ds-04/g-today.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
export const bd = (b) => { board({ ...b, out: OUT, label: 'DS-07 challenges' }); overflow(b.file); };
// DS-04's probe misses a label taller than its button and a sheet's button cut by the screen or the sheet: this adds both.
const OVF = `<script>addEventListener('load', async () => { try { await document.fonts.ready; } catch (e) {} const iss = [];
for (const fig of document.querySelectorAll('figure[data-frame]')) for (const b of fig.querySelectorAll('[data-phone] button')) { const r = b.getBoundingClientRect(), id = fig.dataset.frame + ': "' + b.textContent.trim().slice(0, 30) + '" ';
  if (!r.height) continue;
  if ([...b.querySelectorAll('span')].some((t) => { const q = t.getBoundingClientRect(); return q.height && (q.bottom > r.bottom + 1 || q.top < r.top - 1); })) iss.push(id + 'label overflows its button');
  if (b.closest('[role=dialog],[role=alertdialog]')) for (let a = b.parentElement; a && a.tagName !== 'FIGURE'; a = a.parentElement) { if (getComputedStyle(a).overflow === 'visible') continue;
    const q = a.getBoundingClientRect(); if ((r.top < q.top - 1 && r.bottom > q.top + 1) || (r.bottom > q.bottom + 1 && r.top < q.bottom - 1)) { iss.push(id + 'cut by the edge of its container'); break; } } }
const pre = document.createElement('pre'); pre.id = 'ovf'; pre.textContent = JSON.stringify(iss); document.body.append(pre); });<\/script>`;
function overflow(file) {
  const j = JSON.parse(fs.readFileSync(`${OUT}/${file}.json`, 'utf8')), tmp = `${OUT}/_ovf-${file}`;
  fs.writeFileSync(tmp, fs.readFileSync(`${OUT}/_probe-${file}`, 'utf8').replace('</body>', OVF + '</body>'));
  const dom = execFileSync(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--virtual-time-budget=8000', `--window-size=${j.w},2000`, '--dump-dom', `file://${tmp}`], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const m = dom.match(/<pre id="ovf">(.*?)<\/pre>/s);
  if (!m) throw new Error('overflow probe failed for ' + file);
  const iss = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
  j.issues.push(...iss); fs.writeFileSync(`${OUT}/${file}.json`, JSON.stringify(j, null, 1));
  for (const i of iss) console.log('  ! ' + i);
}
// A board taller than the canvas's 8000 px goes out in parts; frame numbers run on.
export const parts = (b, groups) => groups.forEach((rows, i) => bd({ ...b, file: b.file.replace('.dc.html', `-${i + 1}.dc.html`), title: `${b.title} (${i + 1} of ${groups.length})`, rows }));

export const P = { amira: { name: 'Amira K.', first: 'Amira', ini: 'AK' }, sam: { name: 'Sam K.', first: 'Sam', ini: 'SK' }, kenji: { name: 'Kenji T.', first: 'Kenji', ini: 'KT' } };
const CODE = 'K7Q 4MX';

// Rule 4.6 frame: the longest username (20 characters, DS-05's "3 to 20" for BE-17) and every other string 40% longer, pseudo-localized.
const LONG = 'Bartholomew_Okonkwo9';
const ACC = { a: 'á', e: 'é', i: 'í', o: 'ö', u: 'ü', c: 'ç', n: 'ñ', y: 'ý', A: 'Á', E: 'É', I: 'Í', O: 'Ö', U: 'Ü', C: 'Ç', N: 'Ñ' };
const acc = (x) => x.split(/(&[#\w]+;)/).map((s, i) => (i % 2 ? s : s.replace(/[aeiouycnAEIOUCN]/g, (c) => ACC[c]))).join('');
const pseudo = (t) => { const own = t.split(LONG).join(''); if (!/[A-Za-z]{2}/.test(own) || /^\s*[A-Z]{1,3}\s*$/.test(own)) return t; const n = Math.round(own.trim().length * 0.4);
  return t.replace(/\S[\s\S]*\S|\S/, (w) => `[${w.split(LONG).map(acc).join(LONG)} ${'ẋẋẋẋ '.repeat(n).slice(0, n).trim()}]`); };
export const longer = (s) => { const f = (x) => x && x.replace(/Amira K\.|Amira/g, LONG).replace(/>AK</g, '>BO<').replace(/>([^<>]+)</g, (m, t) => `>${pseudo(t)}<`);
  return { ...s, top: f(s.top), body: f(s.body), pinned: f(s.pinned), bottom: f(s.bottom), layer: f(s.layer) }; };
const VN = { L: 'Light', D: 'Dark', HC: 'High contrast', AX: 'Largest text' };
// A row's frames plus one light frame (e) with longer strings and no reading-order discs.
export const withLonger = (r) => ({ ...r, frames: [...r.variants.split(' ').map((v, i) => ({ id: `${r.id}${'abcd'[i]}`, v, label: VN[v], screen: r.screen })), { id: `${r.id}e`, v: 'L', label: 'Longest username, strings 40% longer', screen: (ctx) => longer(r.screen({ ...ctx, mark: false })) }] });

// Icons DS-04's set lacks, drawn the same way (24 grid, 2 stroke).
const PATHS = { block: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM6 6l12 12', equals: 'M6 9.5h12M6 14.5h12', down: 'M6 9l6 6 6-6',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13.5l1.6 1.2-2 3.5-1.9-.8a7.600 7.600 0 0 1-2 1.200L14.800 20.600h-4l-.3-2a7.600 7.600 0 0 1-2-1.200l-1.900.8-2-3.500 1.600-1.200a7.700 7.700 0 0 1 0-2.400L3.600 9.300l2-3.500 1.900.8a7.600 7.600 0 0 1 2-1.200l.3-2h4l.3 2a7.600 7.600 0 0 1 2 1.200l1.900-.8 2 3.500-1.600 1.200a7.700 7.700 0 0 1 0 2.400z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4', access: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6.500v.5M7.500 9.500h9M12 9.500v4M9.500 17.500l2.500-4 2.500 4',
  speaker: 'M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11', shield: 'M12 3l7.500 3v5.500c0 4.500-3.200 8-7.500 9.500-4.300-1.500-7.500-5-7.500-9.500V6z',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.6.300-1 .8-1 1.500v.5M12 17v.5', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.500V8',
  external: 'M14 4h6v6M20 4l-8.500 8.500M18 14v5H5V6h5', download: 'M12 3.500v11M7.500 10l4.500 4.500 4.500-4.500M4.500 19.500h15',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1' };
export const ic = (n, size = 20, sw = 2) => PATHS[n] ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"><path d="${PATHS[n]}"/></svg>` : icon(n, size, sw);

// Avatar 13.3: neutral initials disc; initials never scale. No initials: a person outline, for a challenge no one has accepted.
export const avatar = (ctx, ini, size = 40) => `<span aria-hidden="true" style="flex: none; display: flex; align-items: center; justify-content: center; width: ${size}px; height: ${size}px; box-sizing: border-box; border-radius: 999px; background: ${ctx.c('surface.sunken')}; border: 2px solid ${ctx.c('border.strong')}; color: ${ctx.c('text.primary')}; font-family: Figtree, Inter, sans-serif; font-size: ${size >= 64 ? 22 : 15}px; line-height: 1; font-weight: 800">${ini ?? icon('user', size / 2, 2.2)}</span>`;

// StatusTag 10.7: strong | positive (always a tick) | neutral | outline. Scales as content.
export function tag(ctx, text, kind = 'outline', iconName) {
  const fg = ctx.c('text.primary'), edge = `border: 2px solid ${ctx.c('border.strong')};`;
  const st = { strong: `background: ${fg}; color: ${ctx.c('text.inverse')}; border: 2px solid ${fg};`, positive: `background: ${ctx.c('success.tint')}; color: ${ctx.c('success')}; ${ctx.hc ? edge : 'border: 2px solid transparent;'}`,
    neutral: `background: ${ctx.c('surface.sunken')}; color: ${ctx.c('text.secondary')}; ${ctx.hc ? edge : 'border: 2px solid transparent;'}`, outline: `${edge} color: ${fg};` }[kind];
  const i = kind === 'positive' ? icon('check', px(ctx, 14), 3) : iconName ? (PATHS[iconName] ? ic(iconName, px(ctx, 14), 2.6) : icon(iconName, px(ctx, 14), 2.4)) : '';
  return `<span style="align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 8px; ${st} ${ty(ctx, 'caption', { w: 700 })}">${i}${esc(text)}</span>`;
}

const QUIZ = { amira: ['World capitals', 'Geography', 8], sam: ['Famous firsts', 'History', 5], kenji: ['The Solar System', 'Science', 8] };
// ChallengeCard 10.6. s: turn | progress | waiting | waitingNamed | won | lost | draw | expired | expiredNone. o: who, sent (you sent the first challenge),
// pinned (its action is the screen's pinned primary, so the card shows none), noTag (under a section title that names its state), noQuiz (drops the visible quiz line), an [card, button, tertiary]. The card is not a control: each has its own route.
export function card(ctx, s, o = {}) {
  const p = P[o.who ?? 'amira'], [quiz, dom, n] = QUIZ[o.who ?? 'amira'], an = o.an ?? [];
  const back = o.sent ? 'Rematch' : 'Challenge back';
  const C = {
    turn: ['Your turn', 'strong', null, `${p.first} challenged you`, 'Ends in 2 days', ['Open challenge', 'secondary']],
    progress: ['In progress', 'outline', null, `You’re playing ${p.first}’s challenge`, 'Ends in 20 hr', ['Continue challenge', 'secondary'], 3],
    waiting: ['Waiting', 'neutral', 'clock', 'Waiting for someone to accept', `You got ${Math.min(6, n - 1)} of ${n}. Ends in 3 days.`, null, 0, 'See the challenge'],
    waitingNamed: ['Waiting', 'neutral', 'clock', `Waiting for ${p.first}`, `You got ${Math.min(6, n - 1)} of ${n}. ${p.first} has 3 days to play.`, null, 0, 'See the challenge'],
    won: ['You won', 'positive', null, `You won against ${p.first}`, `You: 1,020 points. ${p.first}: 860.`, [back, 'secondary'], 0, 'See the comparison'],
    lost: ['You lost', 'outline', 'flag', `${p.first} won`, `${p.first}: 1,110 points. You: 1,020.`, [back, 'secondary'], 0, 'See the comparison'],
    draw: ['Draw', 'outline', 'equals', `A draw with ${p.first}`, 'You both scored 940 points.', [back, 'secondary'], 0, 'See the comparison'],
    // No duration on an expired card: a challenge a block ended reads the same (SAFE-02).
    expired: ['Expired', 'neutral', null, `${p.first}’s challenge ended`, 'It ended before you played it.', [`Play ${quiz}`, 'secondary'], 0, 'See the challenge'],
    expiredNone: ['Expired', 'neutral', null, 'No one accepted', 'Your challenge has ended.', ['Start a new challenge', 'secondary'], 0, 'See your result'],
  }[s];
  const [tg, kind, tic, title, note0, btn0, answered, cmp] = C, note = o.note ?? note0, btn = o.pinned ? null : btn0;
  const meta = `${quiz}, ${dom}`;
  const bar = answered ? `<span style="${ty(ctx, 'footnote', { w: 600, tnum: true })} color: ${ctx.c('card.meta')}">${answered} of ${n} answered</span><span aria-hidden="true" style="display: block; height: 4px; box-sizing: content-box; border-radius: 999px; background: ${ctx.c('progress.track')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : ''}"><span style="display: block; width: ${Math.round(100 * answered / n)}%; height: 4px; border-radius: 999px; background: ${ctx.c('progress.fill')}"></span></span>` : '';
  const col = (x) => `<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px">${x}</div>`;
  const top = `${o.noTag ? '' : tag(ctx, tg, kind, tic)}<h3 style="margin: 0; ${ty(ctx, 'headline')} color: ${ctx.c('card.title')}; overflow-wrap: anywhere">${esc(title)}</h3>`;
  const rest = `${o.noQuiz ? '' : `<p style="margin: 0; ${ty(ctx, 'footnote')} color: ${ctx.c('card.meta')}; overflow-wrap: anywhere">${esc(meta.replace(', ', ' · '))}</p>`}${bar}<p style="margin: 0; ${ty(ctx, 'footnote', { tnum: true })} color: ${ctx.c('card.meta')}; overflow-wrap: anywhere">${esc(note)}</p>`;
  const text = col(top + rest);
  const head = ann(ctx, an[0], `<div style="display: flex; gap: 12px; align-items: flex-start">${ctx.ax ? '' : avatar(ctx, s === 'waiting' || s === 'expiredNone' ? null : p.ini)}${text}</div>`);
  const acts = [btn ? ann(ctx, an[1], button(ctx, btn[0], { variant: btn[1], size: 'M', disabled: o.disabled, icon: btn[0].startsWith('Play') || btn[0].startsWith('Continue') ? 'play' : undefined })) : '', cmp ? ann(ctx, an[2], button(ctx, cmp, { variant: 'tertiary', start: true })) : ''].join('');
  const actBox = acts ? `<div style="display: flex; flex-direction: column; gap: 8px">${acts}</div>` : '';
  // Largest text: the action sits directly under the title, as on the daily card (DS-03 10.1), so it stays on the first screen.
  const inner = ctx.ax ? (actBox ? ann(ctx, an[0], col(top)) + actBox + col(rest) : ann(ctx, an[0], col(top + rest))) : head + actBox;
  return `<article aria-label="${esc(`${tg}. ${title}. ${meta}. ${note}`)}" style="display: flex; flex-direction: column; gap: 12px; box-sizing: border-box; padding: 16px; border-radius: 21px 17px 23px 15px; background: ${ctx.c('card.bg')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border')};` : ''}">${inner}</article>`;
}

// Segmented control 16.6 (Android segmented buttons); radio rows at accessibility text sizes.
export function segmented(ctx, active = 'Inbox', an) {
  const opts = ['Inbox', 'History'], fg = ctx.c('text.primary');
  if (ctx.ax) return ann(ctx, an, `<div role="radiogroup" aria-label="Show" style="display: flex; flex-direction: column">${opts.map((o) => `<div role="radio" aria-checked="${o === active}" style="display: flex; align-items: center; gap: 16px; min-height: 56px"><span aria-hidden="true" style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${o === active ? fg : ctx.c('text.secondary')}">${o === active ? `<span style="width: 16px; height: 16px; border-radius: 999px; background: ${fg}"></span>` : ''}</span><span style="${ty(ctx, 'body', { native: true, w: o === active ? 700 : 400 })}">${o}</span></div>`).join('')}</div>`);
  // 40 dp pill, 48 dp touch target per segment (Material segmented buttons).
  const line = ctx.hc ? fg : ctx.c('border.strong');
  return ann(ctx, an, `<div role="radiogroup" aria-label="Show" style="display: flex; height: 48px">${opts.map((o, i) => `<button role="radio" aria-checked="${o === active}" style="flex: 1; display: flex; align-items: center; height: 48px; padding: 0; border: 0; background: transparent; color: ${fg}; cursor: pointer"><span style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; height: 40px; box-sizing: border-box; border: 1px solid ${line}; ${i ? 'border-left: 0; border-radius: 0 20px 20px 0;' : 'border-radius: 20px 0 0 20px;'} background: ${o === active ? ctx.c('surface.sunken') : 'transparent'}; ${ty(ctx, 'footnote', { native: true, chrome: true, w: o === active ? 700 : 500 })}">${o === active ? icon('check', 18, 2.4) : ''}${o}</span></button>`).join('')}</div>`);
}

// Compete tab screen. A list that is taller than the screen scrolls (the probe reads data-scrolls).
// Enter a code: a labelled icon button in the header; icon and words grow with the text, capped at 1.6× as header chrome (16.2).
const codeAction = (ctx, an) => ann(ctx, an, `<button style="display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 12px; border: 0; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer; ${ty(ctx, 'footnote', { native: true, chrome: true, w: 600 })}">${icon('keyboard', ctx.ax ? 32 : 20, 2)}<span>Enter a code</span></button>`);
export const compete = (ctx, body, o = {}) => ({ top: appBar(ctx, 'Compete', { an: o.an, trail: codeAction(ctx, o.codeAn) }) + (o.banner ?? ''), bottom: tabBar(ctx, 'Compete'), barBg: ctx.c('surface'), body: body.join(''), bodyStyle: o.scrolls ? 'overflow: hidden" data-scrolls="1' : '', pinned: o.pinned, layer: o.layer, oneScreen: o.oneScreen ?? (ctx.ax && !!o.pinned) });
export const listTitle = sectionTitle;
export const enterCode = (ctx, an) => ann(ctx, an, button(ctx, 'Enter a code', { variant: 'tertiary', start: true, icon: 'keyboard' }));
export const toastTab = (ctx, text, o) => `<div data-layer style="position: absolute; left: 16px; right: 16px; bottom: ${ctx.ax ? 136 : 112}px; z-index: 10">${toast(ctx, text, o)}</div>`;
export const toastTop = (ctx, text, o) => `<div data-layer style="position: absolute; left: 16px; right: 16px; top: 96px; z-index: 10">${toast(ctx, text, o)}</div>`;
export const skelCard = (ctx) => `<div style="display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 21px 17px 23px 15px; background: ${ctx.c('card.bg')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border')};` : ''}">${skel(ctx, 20, 8, '40%')}${skel(ctx, 24, 8, '80%')}${skel(ctx, 18, 8, '60%')}${skel(ctx, 48, 24)}</div>`;

// EmptyState 13.8 and ErrorState 13.9 in one shape: mascot, heading, line, then the actions.
export function empty(ctx, o) {
  const body = mascot(ctx.ax ? 64 : 96, o.sad ? ctx.c('text.primary') : ctx.c('brand'), o.sad ? ctx.c('bg') : ctx.c('brand.contrast'), o.pose ?? (o.sad ? 'sad' : 'idle'));
  return `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center; padding: 24px 8px">${body}${ann(ctx, o.an?.[0], `<h2 style="margin: 0; ${ty(ctx, 'title3')} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere">${esc(o.title)}</h2>`)}${ann(ctx, o.an?.[1], `<p style="margin: 0; ${ty(ctx, 'body')} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(o.body)}</p>`)}</div>`;
}

// More options (16.4) and its Material dropdown menu, anchored under the button.
export const more = (ctx, label, an) => ann(ctx, an, `<button aria-label="${esc(label)}" aria-haspopup="menu" style="display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; color: ${ctx.c('text.primary')}; cursor: pointer">${icon('dots', 24, 2.6)}</button>`);
export function menu(ctx, items, an) { // items: [label, iconName]
  const f = ctx.ax ? 2 : 1;
  return `<div data-layer style="position: absolute; ${ctx.ax ? 'left: 16px;' : ''} right: 16px; top: 84px; z-index: 10">${ann(ctx, an, `<div role="menu" style="min-width: 200px; padding: 8px 0; border-radius: 4px; background: ${ctx.c('surface.raised')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : 'box-shadow: 0 2px 6px rgba(0,0,0,0.3);'} color: ${ctx.c('text.primary')}">${items.map(([l, i]) => `<div role="menuitem" style="display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 4px 16px; font-family: Roboto, system-ui, sans-serif; font-size: ${14 * f}px; line-height: ${20 * f}px">${PATHS[i] ? ic(i, 24) : icon(i, 24)}<span style="overflow-wrap: anywhere">${esc(l)}</span></div>`).join('')}</div>`)}</div>`;
}

// Bottom sheet 16.3 with the app's content; with the keyboard up the sheet rides on it. Taller than the screen
// (largest text), it is drawn at full height: scrolled to the field and button above the keyboard, or else to its top.
export function sheetKb(ctx, label, body, kb, end, foot) { // end: drawn scrolled to its foot without the keyboard; foot: pinned under the scrolling content
  return `<div data-layer style="position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; background: rgba(0,0,0,0.5); z-index: 10"><div role="dialog" aria-label="${esc(label)}" style="min-height: 0; display: flex; flex-direction: column; gap: 12px; padding: 0 16px 24px; border-radius: 28px 28px 0 0; background: ${ctx.c('surface.raised')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''} color: ${ctx.c('text.primary')}"><button aria-label="Drag handle" style="flex: none; align-self: center; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border: 0; background: transparent; cursor: pointer"><span style="width: 32px; height: 4px; border-radius: 2px; background: ${ctx.c('border.strong')}"></span></button><div style="min-height: 0; display: grid; grid-auto-rows: max-content; align-content: ${kb || end ? 'end' : 'start'}; gap: 12px; overflow: hidden">${body}</div>${foot ?? ''}</div>${kb ? keyboard(ctx) : `<div style="height: 20px; background: ${ctx.c('surface.raised')}"></div>`}</div>`;
}
export const h = (ctx, text, tok = 'title2', an) => ann(ctx, an, `<h2 style="margin: 0; ${ty(ctx, tok)} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere">${esc(text)}</h2>`);
export const p = (ctx, text, o = {}) => ann(ctx, o.an, `<p style="margin: 0; ${o.icon ? 'display: flex; gap: 8px; align-items: flex-start;' : ''} ${ty(ctx, o.tok ?? 'callout', { tnum: true, w: o.w })} color: ${ctx.c(o.strong ? 'text.primary' : 'text.secondary')}; overflow-wrap: anywhere">${o.icon ? `<span style="display: flex; padding-top: 2px">${icon(o.icon, px(ctx, 18, true))}</span><span style="min-width: 0">${esc(text)}</span>` : esc(text)}</p>`);
// The code as text in a sunken box, read letter by letter ("K, 7, Q, 4, M, X").
export const codeBox = (ctx, an) => ann(ctx, an, `<div role="text" aria-label="Code: K, 7, Q, 4, M, X" style="display: flex; flex-direction: column; gap: 2px; padding: 12px 16px; border-radius: 12px; background: ${ctx.c('surface.sunken')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : ''}"><span style="${ty(ctx, 'footnote', { w: 600 })} color: ${ctx.c('text.secondary')}">Challenge code</span><span style="font-family: ui-monospace, 'Roboto Mono', monospace; font-size: ${px(ctx, 28)}px; line-height: ${px(ctx, 36)}px; font-weight: 700; letter-spacing: 0.12em; color: ${ctx.c('text.primary')}">${CODE}</span></div>`);
// The quiz on its category paper (QuizCard L's paper, as a summary, not a control).
export const quizPaper = (ctx, o = {}) => ann(ctx, o.an, `<div style="display: flex; flex-direction: column; gap: 6px; padding: 20px; border-radius: 28px 22px 30px 20px; background: ${ctx.cat('geography', 'fill')}; color: ${ctx.cat('geography', 'onFill')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''}"><span style="display: flex; align-items: center; gap: 8px; ${ty(ctx, 'footnote', { w: 600 })}">${icon('globe', px(ctx, 16, true))}Geography · 8 questions · about 2 minutes</span><span style="${ty(ctx, 'title2')} overflow-wrap: anywhere">World capitals</span>${o.score ? `<span style="${ty(ctx, 'callout', { w: 600, tnum: true })}">${esc(o.score)}</span>` : ''}</div>`);
// Material exposed dropdown (the native picker for a reason, q11).
export function picker(ctx, value, o = {}) {
  const N = 'Roboto, system-ui, sans-serif', f = ctx.ax ? 2 : 1;
  return ann(ctx, o.an, `<div role="combobox" aria-expanded="${!!o.open}" aria-label="Reason, ${esc(value ?? 'not chosen')}" style="display: flex; flex-direction: column; gap: 4px; font-family: ${N}"><span style="font-size: ${14 * f}px; line-height: ${20 * f}px; font-weight: 500">Reason</span><span style="display: flex; align-items: center; gap: 8px; min-height: 56px; box-sizing: border-box; padding: 8px 12px 8px 16px; border-radius: 4px; border: ${o.open ? 2 : 1}px solid ${o.open ? ctx.c('text.primary') : ctx.c('border.strong')}; background: ${ctx.c('surface.raised')}; color: ${value ? ctx.c('text.primary') : ctx.c('text.secondary')}; font-size: ${16 * f}px; line-height: ${24 * f}px"><span style="flex: 1; min-width: 0; overflow-wrap: anywhere">${esc(value ?? 'Choose a reason')}</span>${ic('down', 24)}</span></div>`);
}
export const optionList = (ctx, opts, pick) => `<div role="listbox" style="display: flex; flex-direction: column; margin-top: -8px; padding: 8px 0; border-radius: 4px; background: ${ctx.c('surface')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : `border: 1px solid ${ctx.c('border')};`}">${opts.map((o) => `<div role="option" aria-selected="${o === pick}" style="display: flex; align-items: center; min-height: 48px; padding: 4px 16px; background: ${o === pick ? ctx.c('surface.sunken') : 'transparent'}; ${ty(ctx, 'callout', { native: true })} color: ${ctx.c('text.primary')}">${esc(o)}</div>`).join('')}</div>`;
export { ty, px, esc, icon, mascot, button, appBar, ann, tabBar, toast, alertDialog, textField, keyboard, offlineBanner, cells, skel };

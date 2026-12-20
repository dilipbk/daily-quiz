// The screens under the chrome, from the DS-04, DS-06 and DS-07 parts, so the header and tab bar are judged in place.
import { yourTurn, dailyCard, sectionTitle, daily5, goal } from '../ds-04/g-today.mjs';
import { segmented, card, listTitle, empty } from '../ds-07/g-compete.mjs';
import { avatarXl, xpBar, stat, statList, badgeGrid, BADGES, row as setRow, group, ME } from '../ds-07/g-settings.mjs';
import { grid, listItem, RECENT } from '../ds-06/g-explore.mjs';
import { button, keyboard, answers, QUIZ, marksAt } from '../ds-04/lib.mjs';
import { screen as playScreen } from '../ds-04/g-choice.mjs';
import { ann, ty, esc, ic } from './g-chrome.mjs';

const col = (ctx, an, parts) => ann(ctx, an, `<div style="display: flex; flex-direction: column; gap: 12px">${parts.join('')}</div>`);
export const today = (ctx, an) => col(ctx, an, [yourTurn(ctx, 0), dailyCard(ctx, 'available', { an: [0, 0] }), sectionTitle(ctx, 'More for today'), daily5(ctx, 0), goal(ctx, 0, 0, 50)]);
export const compete = (ctx, an) => col(ctx, an, [segmented(ctx, 'Inbox'), listTitle(ctx, 'Your turn'), card(ctx, 'turn', { pinned: true }), listTitle(ctx, 'In progress'), card(ctx, 'progress', { who: 'kenji' })]);
export const competePin = (ctx, an) => ann(ctx, an, button(ctx, 'Open challenge'));
export const profile = (ctx, an) => col(ctx, an, [`<div style="display: flex; ${ctx.ax ? 'flex-direction: column; align-items: flex-start;' : 'align-items: center;'} gap: 16px; padding-top: 8px">${avatarXl(ctx, ME.ini, 6)}<div style="display: flex; flex-direction: column; gap: 2px; min-width: 0"><h2 style="margin: 0; ${ty(ctx, 'title1')} color: ${ctx.c('text.primary')}">${ME.user}</h2><p style="margin: 0; ${ty(ctx, 'callout', { w: 600 })} color: ${ctx.c('text.secondary')}">Level 6</p></div></div>`,
  xpBar(ctx, 14, 120, 6, 0, { noLevel: true }), statList(ctx, [stat(ctx, 'flame', 'Current streak', '12 days', { lit: true }), stat(ctx, 'trophy', 'Best streak', '21 days'), stat(ctx, 'check', 'Quizzes played', '48'), stat(ctx, 'star', 'Accuracy', '78%', { aria: 'Accuracy: 78% of answers right' })])]);
export const badges = (ctx, an) => col(ctx, an, [`<p style="margin: 0; ${ty(ctx, 'callout', { w: 600, tnum: true })} color: ${ctx.c('text.secondary')}">7 of 15 earned</p>`, badgeGrid(ctx, BADGES.slice(0, 12))]);
export const settings = (ctx, an) => col(ctx, an, [group(ctx, '', [setRow(ctx, { label: 'Account', sub: `${ME.user} · ${ME.email}`, lead: 'user' }), setRow(ctx, { label: 'Play', sub: 'Standard mode · Standard timer', lead: 'play' }), setRow(ctx, { label: 'Notifications', sub: 'Streak reminder at 7:30 PM', lead: 'bell' }),
  setRow(ctx, { label: 'Accessibility', sub: 'Contrast, answer size, font, motion', lead: 'access' }), setRow(ctx, { label: 'Sound and haptics', sub: 'Sound effects on · Haptics on', lead: 'speaker' }), setRow(ctx, { label: 'Language', sub: 'English', lead: 'globe' })])]);
export const explore = (ctx, an) => col(ctx, an, [grid(ctx, ['science', 'history', 'geography', 'arts', 'nature', 'sports'])]);
export const recent = (ctx, an) => col(ctx, an, [`<h2 style="margin: 8px 0 0; ${ty(ctx, 'headline', { w: 700 })} color: ${ctx.c('text.primary')}">Recent searches</h2>`, ...RECENT.slice(0, 3).map((t) => listItem(ctx, { lead: 'clock', title: t, remove: true }))]);
export const blocked = (ctx, an) => col(ctx, an, [empty(ctx, { title: 'No blocked players', body: 'If you block someone from a challenge, they’ll be listed here, and you can unblock them any time.' })]);
export const kb = (ctx) => keyboard(ctx, { action: ic('search', 20) });

// The search field in the header (Explore): a button at rest that opens the search view; a field with the caret in it there.
export const searchField = (ctx, o = {}) => ann(ctx, o.an, `<div style="${o.inline ? 'flex: 1; min-width: 0; display: flex' : 'padding: 0 16px 8px'}"><${o.focus ? 'label' : 'button'} ${o.focus ? '' : 'aria-label="Search quizzes and topics"'} style="flex: 1; display: flex; align-items: center; gap: 8px; width: 100%; min-height: 48px; box-sizing: border-box; padding: 0 16px; border: ${o.focus ? `2px solid ${ctx.c('text.primary')}` : `${ctx.hc ? 2 : 1}px solid ${ctx.c('border.strong')}`}; ${o.state === 'pressed' ? `transform: scale(0.94);${ctx.hc ? ` box-shadow: inset 0 0 0 2px ${ctx.c('text.primary')};` : ''}` : ''}  border-radius: 24px; background: ${o.state === 'pressed' && !ctx.hc ? ctx.c('border') : ctx.c('surface.sunken')}; color: ${ctx.c('text.secondary')}; text-align: start; ${ty(ctx, 'body', { chrome: true })}">${ic('search', 20)}<span style="${o.focus ? `color: ${ctx.c('text.primary')}` : ''}">${o.focus ? `volc<span aria-hidden="true" style="display: inline-block; width: 2px; height: 1.1em; vertical-align: -0.15em; background: ${ctx.c('text.primary')}"></span>` : 'Search quizzes and topics'}</span></${o.focus ? 'label' : 'button'}></div>`, o.inline ? 'flex: 1; min-width: 0; display: flex' : '');

// The session (DS-04 board 8): a full-screen modal, its own header, no tab bar.
export function play(ctx) {
  const q = QUIZ[0];
  const s = playScreen(ctx, { q, i: 0, marks: marksAt(0), timer: { secs: 12, frac: 0.6, state: 'running' }, zone: answers(ctx, q.options.map((o) => [o, 'idle'])) });
  return { bg: s.bg, homeBg: s.bg, head: s.top, body: s.body + (s.answers ?? '') };
}
export { esc };

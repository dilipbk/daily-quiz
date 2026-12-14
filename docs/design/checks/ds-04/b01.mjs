import { board, phone, appBar, streakChip, avatarBtn, tabBar, dailyCard, moduleCard, goalRing, miniFan, DAILY5, ann, mascot, button, ty, line, icon, esc } from './lib.mjs';
import { yourTurn, turnRow } from './g-today.mjs';

const head = (ctx, o = {}) => appBar(ctx, 'Today', { sub: 'Sunday, December 13', an: 1, trail: ann(ctx, 2, streakChip(ctx, o.streak ?? 12, { lit: o.lit ?? false })) + ann(ctx, 3, avatarBtn(ctx)) });
const sectionTitle = (ctx, t) => `<h2 style="margin: 8px 0 0; ${ty(ctx, 'headline', { w: 700 })} color: ${ctx.c('text.primary')}">${esc(t)}</h2>`;
const daily5 = (ctx, n) => ann(ctx, n, moduleCard(ctx, { lead: miniFan(ctx, DAILY5), title: 'Daily 5', meta: '5 questions picked for you', play: true, aria: 'Play Daily 5. 5 questions picked for you, about 1 minute.' }));
const goal = (ctx, n, done = 0, g = 20) => ann(ctx, n, moduleCard(ctx, { lead: goalRing(ctx, done, g), title: 'Daily goal', meta: done >= g ? `Goal met · ${done} XP today` : `${done} of ${g} XP today`, chevron: true, aria: done >= g ? `Daily goal. Goal met. ${done} XP today. Goal: ${g} XP.` : `Daily goal. ${done} of ${g} XP today. Opens the goal choices.` }));
const turn = (ctx, n) => ann(ctx, n, moduleCard(ctx, { lead: `<span style="display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; box-sizing: border-box; border-radius: 20px; background: ${ctx.c('surface.sunken')}; border: 2px solid ${ctx.c('border.strong')}; ${ty(ctx, 'footnote', { w: 700, chrome: true })}">SK</span>`, tag: 'Your turn', title: 'Sam challenged you', meta: 'History · 5 questions · ends in 2 days', play: true, aria: 'Play Sam’s challenge. History, 5 questions, ends in 2 days.' }));
const usernameCard = (ctx, n) => ann(ctx, n, `<section aria-label="Your name" style="display: flex; flex-direction: column; gap: 4px; padding: 16px; border-radius: 21px 17px 23px 15px; background: ${ctx.c('card.bg')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border')};` : ''}"><h2 style="margin: 0; ${ty(ctx, 'headline')} color: ${ctx.c('card.title')}">You’re QuietFalcon42</h2><p style="margin: 0; ${ty(ctx, 'callout')} color: ${ctx.c('card.meta')}">We picked this name for you. Friends see it when you challenge them.</p><div style="display: flex; ${ctx.ax ? 'flex-direction: column;' : ''} gap: 8px; align-items: flex-start">${button(ctx, 'Change name', { variant: 'tertiary', start: true })}<span style="display: flex; margin-left: ${ctx.ax ? 0 : 8}px">${button(ctx, 'Keep this name', { variant: 'tertiary', start: true })}</span></div></section>`);

const returning = (ctx) => ({ top: head(ctx), bottom: tabBar(ctx), barBg: ctx.c('surface'), body: [
  yourTurn(ctx, 4), ann(ctx, 5, dailyCard(ctx, 'available', { an: [0, 6] })), sectionTitle(ctx, 'More for today'), daily5(ctx, 7), goal(ctx, 8, 0, 50)].join('') });
const turnOpen = (ctx) => ({ top: head(ctx), bottom: tabBar(ctx), barBg: ctx.c('surface'), body: [
  turnRow(ctx, true), turn(ctx, 0), dailyCard(ctx, 'available'), sectionTitle(ctx, 'More for today'), daily5(ctx, 0), goal(ctx, 0, 0, 50)].join('') });
const firstDay = (ctx) => ({ top: head(ctx, { streak: 0 }), bottom: tabBar(ctx), barBg: ctx.c('surface'), body: [
  dailyCard(ctx, 'available'), sectionTitle(ctx, 'More for today'), daily5(ctx), goal(ctx, 0, 0, 20)].join('') });
const withName = (ctx) => ({ top: head(ctx, { streak: 1, lit: true }), bottom: tabBar(ctx), barBg: ctx.c('surface'), body: [
  dailyCard(ctx, 'available'), usernameCard(ctx, 4), sectionTitle(ctx, 'More for today'), daily5(ctx), goal(ctx, 0, 40, 20)].join('') });

board({ n: 1, file: 'ds04-01-today-available.dc.html', title: 'Today: daily available', short: 'Today', reqs: '§9.1, DLY-04 (available), DLY-01, DLY-02, XP-03, STK-01, A11Y-01, A11Y-03, A11Y-07',
  intro: 'The first of the four DLY-04 card states. Today’s modules run in §9.1’s order of urgency: the header (streak and avatar as bar items of the native top app bar), “Your turn”, the Global Daily card, Daily 5, the daily goal ring. A module with nothing to show collapses. The daily card owns Today’s one primary action while it has a quiz to play (DS-03 10.1); every other action is secondary.',
  notDrawn: 'Loading, slow, error and offline: board 5. In progress, completed and next unlock: boards 2, 3 and 4. League mini-status (V1), coins (V1) and the event banner (V2) are not in the MVP.',
  rows: [
    { id: '1.1', title: 'Default: a returning player', variants: 'L D HC AX', screen: returning,
      desc: 'Taps from launch to the first question: 1 (Play today’s quiz), as the experience map counts it. The primary’s top sits at 434 of 915 dp at the default size, under “Your turn” when a challenge waits (§9.1 fixes this layout, so rule 1.6’s lower-half default does not apply). On a 390 × 844 iPhone the card is the same height from the top. The date under the title is the device’s local date (DLY-02), formatted by Intl. <b>Largest text (1.1d):</b> at accessibility text sizes “Your turn” closes to its one-line title row above the card, with the number waiting; a tap opens it in place (ADR 0115). The row is a button, “Your turn. 1 challenge.”, collapsed; §9.1’s order stays and “Play today’s quiz” starts at 510 dp, on the first screen. Where “Your turn” holds Today’s primary (4.1d) it stays open.',
      notes: {
        'Reading order': ['“Today”, heading; then “Sunday, December 13”', '“Streak: 12 days. Not played yet today.”, button', '“Profile”, button', '“Your turn”, heading; “Play Sam’s challenge. History, 5 questions, ends in 2 days.”, button', '“Today’s quiz. Science and 4 more subjects. 8 questions, about 2 minutes.”, one item in the group “Today’s quiz”', '“Play today’s quiz”, button', '“More for today”, heading; “Play Daily 5. 5 questions picked for you, about 1 minute.”, button', '“Daily goal. 0 of 50 XP today.”, button; hint “Opens the goal choices”', 'Tabs: Today (selected), Explore, Compete, Profile'],
        'Role, label, state': 'The daily card is a group with two stops: its text as one item, then its button. Each module card is one button whose label names its action (“Play Daily 5”, “Play Sam’s challenge”); the play mark is decoration. The mascot, the fan of cards, every icon and the goal ring’s drawing are hidden. The streak chip is an outline flame until a qualifying session is played today, then solid (DS-03 12.1): shape and words, not colour alone.',
        'Focus and announcements': 'On arrival focus starts on the heading. Returning from a session, focus goes to the card that was played and its new title is read.',
        'Haptics and sound': 'Play today’s quiz: tap. Every other tappable: selection. No sound.',
        'Motion': 'Trigger: Today’s data arrives. Cards fade in together (opacity, base). Trigger: a press. Press: scale 0.98 (instant, snappy) plus a 12% veil of the control’s own ink. Nothing loops (rule 3.6).',
        'Reduce Motion': 'One fade of 150 ms; press shows the veil alone. The mascot is a still image.',
        'Taps': '1 to the first question of the Global Daily. 1 to Daily 5. 1 to the challenge. 1 to the goal choices (board 6).',
        'Reach and targets': 'Play today’s quiz 332 × 56. Each module card is one target, 380 wide and at least 72 high. Streak and avatar 48 × 48. Module cards 8 dp apart.',
        'Copy forms': '“8 questions” / “1 question”; “about 2 minutes” / “about 1 minute”; “Science and 4 more subjects” / “and 1 more subject”; “ends in 2 days” / “ends in 1 day”, “ends today”. All through Intl plural rules (L10N-09).',
        'Tokens and components': 'Native top app bar and navigation bar (16.1, 16.2); StreakFlame inline (12.1); Avatar (13.3); DailyCard available (10.1): category.science.fill and onFill, radius cutPaper; module cards: card.bg, card.title, card.meta, radius cutPaperM; the play mark in button.secondary colours; DailyGoalRing (12.4); ChallengeCard “your turn” as a stand-in (its states are DS-07’s). Type title1, headline, callout.',
      } },
    { id: '1.2', title: 'A new player’s first Today (empty)', variants: 'L D', screen: firstDay,
      desc: 'The empty state of Today: no streak yet, nothing in “Your turn”, nothing to continue. Those modules collapse (§9.1); nothing says “no challenges yet”. The goal is Casual, 20 XP, until the player picks another (question 2). A player who left the first quiz of onboarding lands here too (spec 1.5).',
      notes: {
        'Reading order': ['“Today”, heading; the date', '“Streak: 0 days. Not played yet today.”, button', '“Profile”, button', 'The daily card’s text, then “Play today’s quiz”, button', '“More for today”, heading; “Play Daily 5…”, button', '“Daily goal. 0 of 20 XP today.”, button', 'Tabs'],
        'Role, label, state': 'As 1.1. The streak chip shows 0 with the outline flame; there is no blame copy for a streak that has not started (principle 5).',
        'Focus and announcements': 'As 1.1.',
        'Haptics and sound': 'As 1.1.',
        'Motion': 'As 1.1.',
        'Reduce Motion': 'As 1.1.',
        'Taps': '1 to the first question.',
        'Reach and targets': 'As 1.1.',
        'Tokens and components': 'As 1.1, without ChallengeCard.',
      } },
    { id: '1.3', title: 'With the username card', variants: 'L D', screen: withName,
      desc: 'Shown once, on the first Today after the first finished quiz (DS-05 critique finding 15; ruling 11 of DS-05). “Change name” opens the username screen (DS-05 board 11); “Keep this name” dismisses the card for good. Neither is a primary: the daily card keeps Today’s one primary.',
      notes: {
        'Reading order': ['Header, as 1.1 (“Streak: 1 day. Played today.”)', 'The daily card', '“You’re QuietFalcon42. We picked this name for you. Friends see it when you challenge them.”, one item', '“Change name”, button', '“Keep this name”, button', 'Daily 5; the daily goal (“Goal met. 40 XP today.”)', 'Tabs'],
        'Role, label, state': 'The card is a group named “Your name”. The goal ring is complete: a tick replaces the number and the label says “Goal met”.',
        'Focus and announcements': 'After “Keep this name” the card fades out and focus moves to the next module’s heading. Nothing is announced.',
        'Haptics and sound': 'Both buttons: selection. No sound.',
        'Motion': 'Trigger: a tap on “Keep this name”. The card leaves by a fade and the modules below rise into its place (opacity and transform, base, gentle).',
        'Reduce Motion': 'Fade of 150 ms; the modules below change place without moving.',
        'Taps': '1 to the username screen; 1 to dismiss.',
        'Reach and targets': 'Both buttons: 48 high, start-aligned, 8 dp apart.',
        'Tokens and components': 'card.bg, card.title, card.meta, radius cutPaperM; Button tertiary (13.1); DailyGoalRing complete.',
      } },
    { id: '1.4', title: 'Largest text: “Your turn” opened', frames: [{ id: '1.4a', label: 'Largest text', v: 'AX', screen: turnOpen }],
      desc: 'The row of 1.1d after one tap (ADR 0115): the challenge card opens in place under the row and the daily card moves down. A second tap on the row closes it. The row stays one line; the card under it is the card of 1.1 at the largest text, without its leading art.',
      notes: {
        'Reading order': ['Header, as 1.1', '“Your turn. 1 challenge.”, button, expanded', '“Play Sam’s challenge. History, 5 questions, ends in 2 days.”, button', 'The daily card and the modules below, as 1.1'],
        'Role, label, state': 'The row is a button with the expanded state; the count is part of its label. The challenge card is one button, as 1.1.',
        'Focus and announcements': 'Focus stays on the row; the platform announces “expanded”. The card is the next stop.',
        'Haptics and sound': 'The row: selection. No sound.',
        'Motion': 'Trigger: a tap on the row. The card fades in under the row and the modules below move down (opacity and transform, base, gentle); the chevron turns (transform, fast).',
        'Reduce Motion': 'The card appears with a fade of 150 ms; nothing slides and the chevron changes at once.',
        'Taps': '1 to open; then 1 to the challenge. The daily’s primary is one scroll away while the row is open.',
        'Reach and targets': 'The row is 380 wide and at least 56 high; the card is 8 dp under it.',
        'Tokens and components': 'As 1.1: text.primary, headline at 700, StatusTag for the count; ChallengeCard “your turn” (a stand-in; its states are DS-07’s).',
      } },
  ] });

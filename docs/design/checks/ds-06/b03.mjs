import { xboard, conditions, listShell, listItem, heading, quizS, Q, DOM, ty, esc, swatch, LIST_NOTES, LEGEND_FORMS, ann, skel, skList } from './g-explore.mjs';

const TOPICS = [['Space', 14], ['Earth science', 3], ['The human body', 2], ['Chemistry', 2], ['Physics', 2], ['Inventions', 1]];
const shell = listShell('Science');
const paper = (ctx) => `<div style="display: flex; align-items: center; gap: 16px; padding: 16px; border-radius: 21px 17px 23px 15px; background: ${ctx.cat('science', 'fill')}; color: ${ctx.cat('science', 'onFill')}; ${ctx.hc ? `border: 2px solid ${ctx.c('border.strong')};` : ''}">${swatch(ctx, 'science', 56).replace(/background: [^;]+;/, 'background: transparent;')}<p style="margin: 0; ${ty(ctx, 'callout', { w: 600, tnum: true })}">24 quizzes in 6 topics</p></div>`;
const items = (ctx) => [ann(ctx, 2, paper(ctx)), heading(ctx, 'Topics', { an: 3 }), ...TOPICS.map(([t, n], i) => listItem(ctx, { dom: 'science', title: t, sub: `${n} ${n === 1 ? 'quiz' : 'quizzes'}`, an: i ? 0 : 4 })), heading(ctx, 'All Science quizzes', { an: 5 }), quizS(ctx, Q.solar, 'new'), quizS(ctx, Q.volcano, 'new'), quizS(ctx, Q.moon, 'progress'), quizS(ctx, Q.planets, 'completed')];
const blocks = (ctx) => `${skel(ctx, 88, 16)}<!--msg-->${skList(ctx, 4).replace('<!--msg-->', '')}`;

xboard({ n: 3, file: 'ds06-03-domain.dc.html', title: 'Domain', short: 'Science', reqs: 'EXP-02, EXP-05, §8.2, A11Y-01, A11Y-03',
  intro: 'A category card pushes its domain (EXP-02: domain, topic, quiz list). The page opens on the category paper with the count, then its topics as Material list items (G2, q21), then every quiz in the domain as QuizCard S rows, paged as board 5 shows.',
  notDrawn: 'Empty and no results: n/a. Every domain has topics in the code taxonomy (ADR 0114 d11); a topic with no live quiz is left out of this list until it has one (board 4 draws it reached from a link). Offline with nothing saved: a domain is reached only from Explore, which is drawn on board 2 for that case. The player’s level in a topic is V1 (EXP-02).',
  rows: [
    { id: '3.1', title: 'Default', variants: 'L D HC AX', screen: (ctx) => shell(ctx, items(ctx)), machine: { screen: 'Domain', state: 'default' },
      desc: 'Science: the paper header, six topics with their counts, then the domain’s quizzes in the three card states (new, in progress, completed). A topic row opens its quiz list (board 4).',
      notes: { 'Reading order': ['“Back”, button; “Science”, heading', '“24 quizzes in 6 topics”', '“Topics”, heading', 'Each topic, link: “Space, 14 quizzes”', '“All Science quizzes”, heading; each QuizCard S, one button', 'Tabs'],
        'Role, label, state': 'Topic rows are links (they push a page); QuizCard S rows are buttons labelled as DS-03 10.3.', 'Focus and announcements': 'Focus starts on Back, then the heading, as the platform does on a push.', ...LIST_NOTES,
        'Taps': 'Explore tab, category, topic, quiz, Play: 5 to a first question.', 'Copy forms': LEGEND_FORMS + ' “24 quizzes in 6 topics” / “1 quiz in 1 topic”.', 'Tokens and components': 'Native header 16.2; category.science.fill / .onFill paper (radius cutPaperM); Material list items (G2: text.primary, text.secondary) led by the 40 dp domain swatch, as the topic rows in search (7.2, 8.1); QuizCard S 10.3.' } },
    ...conditions({ n: 3, start: 2, tabs: true, screen: 'Domain', shell, blocks, cached: items, what: 'the domain page', kinds: ['loading', 'slow', 'error', 'offline'], cachedAX: false,
      errTitle: 'Science didn’t load', errBody: 'Check your connection, then try again.', banner: 'You’re offline. Showing what was saved.' }),
  ] });

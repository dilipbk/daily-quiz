import { parts, row, top, header, todayHead, tabBar, labelBtn, challenges } from './g-chrome.mjs';
import { TAB } from './notes.mjs';
import { today, compete, competePin, explore, searchField } from './content.mjs';

const n = (o) => ({ ...TAB, ...o });
const DE = { Today: 'Heute', Explore: 'Entde&shy;cken', Compete: 'Wettbe&shy;werb', Profile: 'Profil' };

const B = { n: 3, file: 'ds13-03-tab-bar.dc.html', title: 'Tab bar', short: 'Tab bar', reqs: '§8.1, §9.1, CHL-03, §12.1 (amended by ADR 0133), §12.5, §12.6, A11Y-01, A11Y-03, A11Y-04, A11Y-05, A11Y-07, A11Y-11, L10N-02',
  intro: 'The app’s own tab bar, the same on iPhone and Android: three tabs at MVP (Explore joins behind its flag, 3.5). It is a shelf of `surface`, one tonal step from the page, flush with the bottom edge and running under the home indicator or the gesture handle: no shadow, no floating capsule, no blur. The selected tab is marked by a piece of cut ink paper behind its icon, the cut-paper shape of the brand’s cards (radius cutPaperS), and a bolder label. Labels are always shown.',
  notDrawn: 'Disabled tab: none, every tab always opens. A tab that appears or disappears while the app runs: none; Explore’s flag is read once at launch (as today). A badge on Today or Profile: none at MVP; only Compete counts (CHL-03). Loading, error and offline: the bar does not change; each tab’s screen carries its own state.',
};
const R = [
  row('3.1', 'Today selected, a badge on Compete', 'Two challenges are the player’s turn (CHL-03): the count sits on the corner of Compete’s icon, ink on the bar with a 2 ring of `surface` to part it from the icon. It counts Your turn challenges only, and goes when none is left.',
    n({ 'Reading order': ['Today, heading … (board 1)', 'The modules', 'Today, tab, 1 of 3, selected', `Compete, tab, 2 of 3, ${challenges(2)}`, 'Profile, tab, 3 of 3'], 'Badge': 'A count, 20 tall, at least 20 wide, caption 700 with tabular figures; 1 to 9, then “9+” (3.4). The full count is in the label. No dot without a number.' }),
    (ctx, p) => ({ top: top(ctx, p, todayHead(ctx)), body: today(ctx, 1), tabs: tabBar(ctx, { badge: { Compete: 2 }, an: 2 }) })),
  row('3.2', 'Pressed', 'Compete pressed while Today is selected: the 12% veil of text.primary in the cut-paper shape, the icon in text.primary, scaled to 0.98. Compete is selected when the finger lifts inside its target.',
    n({}), (ctx, p) => ({ top: top(ctx, p, todayHead(ctx)), body: today(ctx), tabs: tabBar(ctx, { pressed: 'Compete', badge: { Compete: 2 } }) }), 'L D HC AX'),
  row('3.3', 'Keyboard focus', 'With a hardware keyboard (tablets and the web, A11Y-11): a 2 focus.ring outline round the whole tab. Tab moves into the bar after the content; the arrow keys move along it; Enter or Space selects.',
    n({}), (ctx, p) => ({ top: top(ctx, p, todayHead(ctx)), body: today(ctx), tabs: tabBar(ctx, { focus: 'Compete', badge: { Compete: 2 } }) }), 'L D HC AX'),
  row('3.4', 'Compete selected: 1 and 9+', 'The badge on the selected tab keeps its `surface` ring, so it stays apart from the ink shape. iPhone frames show 1 (“1 challenge for you to play”); Android frames show 12, drawn “9+” and read in full.',
    n({}), (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Compete', actions: [labelBtn(ctx, 'keyboard', 'Enter a code')] })), body: compete(ctx), pinned: competePin(ctx), tabs: tabBar(ctx, { active: 'Compete', badge: { Compete: p === 'ios' ? 1 : 12 } }) }), 'L D HC AX'),
  row('3.5', 'Four tabs: Explore on', 'When the Explore flag is on (§8.1’s four tabs): Today, Explore, Compete, Profile. Explore’s header carries its search field under the title, a button that opens the search view (board 4). Nothing else changes.',
    n({ 'Reading order': ['Explore, heading', 'Search quizzes and topics', 'The category grid (DS-06 board 1)', 'Today, Explore (selected), Compete, Profile tabs'] }),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Explore', an: 1, below: searchField(ctx, { an: 2 }) })), body: explore(ctx, 3), tabs: tabBar(ctx, { active: 'Explore', explore: true, an: 4 }) }), 'L D HC AX'),
  row('3.6', 'Long labels: German, four tabs', 'Rule 4.6: “Entdecken” and “Wettbewerb” are the longest tab labels the first languages bring; this is the densest bar: four tabs, two long labels and a “9+” badge. At the default size they fit; at the largest text they break at their hyphenation points (Entde-cken, Wettbe-werb) and the bar grows by one line. Only the header and the bar are in German here, their screen-reader labels too (“Wettbewerb, Tab, 3 von 4”); the modules are DS-04’s strings.',
    n({}), (ctx, p) => ({ top: top(ctx, p, todayHead(ctx, { title: 'Heute', sub: 'Sonntag, 20. Dezember', streakAria: 'Serie: 12 Tage. Heute noch nicht gespielt.', avatarAria: 'Profil' })), body: today(ctx), tabs: tabBar(ctx, { explore: true, labels: DE, badge: { Compete: 12 } }) }), 'L HC AX'),
];
parts(B, [R.slice(0, 3), R.slice(3)]);

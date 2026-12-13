import { board, button, ann, skeleton, DAILY5 } from './lib.mjs';
import { shareCard, shareText, shareStep, center, caption, notice, systemShare } from './g-review.mjs';

const D5 = { kind: 'Daily 5', doms: DAILY5, marks: ['c', 'c', 'c', 'i', 'c'] };
const NOTE = 'Friends get the picture and this text. Neither shows a question or an answer.';
const share = (ctx, n) => ann(ctx, n, button(ctx, 'Share result', { icon: 'share' }));
// The default sheet: picture, text version, what is sent, the one primary.
const step = (card = {}, o = {}) => (ctx) => { const a = o.an && !o.over; return shareStep(ctx, [
  ann(ctx, a ? 3 : 0, center(o.making ? `<div role="img" aria-label="Making the share image" style="width: 220px">${skeleton(ctx, 275, 16)}</div>` : shareCard(ctx, { ...card, w: 220 }))),
  ann(ctx, a ? 4 : 0, shareText(ctx, card)), ann(ctx, a ? 5 : 0, caption(ctx, NOTE))], share(ctx, a ? 6 : 0),
  { an: a ? 1 : 0, score: card.kind ? '4 of 5' : undefined, offline: o.offline, over: o.over ? systemShare(ctx, shareCard(ctx, { w: 56 })) : '' }); };
const failed = (ctx) => shareStep(ctx, [ann(ctx, 2, notice(ctx, 'We couldn’t make the share image', 'You can still share your result as text.')), ann(ctx, 3, shareText(ctx))], ann(ctx, 4, button(ctx, 'Share as text', { icon: 'share' })), { an: 1 });
const image = (card) => (ctx) => `<div data-phone style="width: 412px; display: flex; justify-content: center"><div data-scroll>${shareCard(ctx, card)}</div></div>`;
const VN = { L: 'Light', D: 'Dark', HC: 'High contrast' };

board({ n: 19, file: 'ds04-19-share.dc.html', title: 'Share', short: 'Share', reqs: 'DLY-05, RES-02, RES-05, OFF-06, A11Y-01, A11Y-03, A11Y-05, L10N-09',
  intro: 'The share step (DLY-05): a native bottom sheet opened by “Share result” on the results (board 17) and on Today’s completed card (board 3). It shows what will be sent: the share image (score, result grid, category colours; no question or answer text) and its text version (the result in words, a symbol grid, the link). One primary, “Share result”, hands both to the system share sheet. “Next quiz” stays on the results behind the sheet. The results behind the scrim are a stand-in; board 17 is their source.',
  notDrawn: 'Loading: n/a, nothing is fetched; the image is drawn on the phone (19.3 covers the moment before it is ready). Empty: n/a, the step exists only for a finished quiz. Offline: 19.5 (nothing changes). Error: 19.3. The receiving app and the web page behind “octoday.app” are not this ticket’s.',
  rows: [
    { id: '19.1', title: 'Default: the Global Daily, 6 of 8', variants: 'L D HC AX', screen: step({}, { an: true }),
      desc: 'The picture follows the player’s theme (DS-03 14.3) and never the text size: it is a fixed image. The text version carries the description a share sheet cannot (DS-03 14.5). At the largest text the sheet opens at its full-height detent, the text version drops its box for two rules so “octoday.app” keeps one line, and “Share result” stays pinned.',
      notes: {
        'Reading order': ['“Share your result”, heading; focus lands here when the sheet opens', '“Drag handle”, button; it and the scrim dismiss the sheet', '“Share image preview: Global Daily, December 13, 2026, 6 of 8, 13-day streak.”, image', 'The text version, read as one block: “Octoday Global Daily, December 13, 2026: 6 of 8, 6 right and 2 wrong, on a 13-day streak. octoday.app.”', '“Friends get the picture and this text. Neither shows a question or an answer.”', '“Share result”, button'],
        'Role, label, state': 'A modal sheet named “Share your result”. The preview is one image with one label; the mascot, the fan and the grid inside it are hidden. The text preview is static text; the symbol line is hidden from the reader in the app, because the line before it says the same in words. Squares in the picture tell correct from incorrect by shape and mark: a filled square with a tick, an outlined square with a cross (A11Y-05).',
        'Focus and announcements': 'Opening: focus to the heading. After the system share sheet closes, shared or not, the app’s sheet closes and focus returns to the “Share result” button that opened it. Nothing is announced: the system says what it did.',
        'Haptics and sound': 'Share result: tap. Drag handle: the platform’s own. No sound.',
        'Motion': 'The sheet slides up over the scrim (the platform’s). The picture fades in when it is ready (opacity, base). Press on Share result: scale 0.98 (instant, snappy) plus a 12% veil of its own ink.',
        'Reduce Motion': 'The platform’s own for the sheet. The picture appears with a fade of 150 ms. Press: the veil alone.',
        'Taps': '2 from the results to the system share sheet (Share result, then Share result); the same from Today’s completed card.',
        'Reach and targets': 'Share result 380 × 56, the lowest control in the sheet. Drag handle 48 × 48. On a 390 × 844 iPhone the sheet has a Close button beside the title instead of the handle (DS-03 16.3) and the primary sits in the same place.',
        'Copy forms': '“6 of 8: 6 right, 2 wrong” / “1 of 1: 1 right, 0 wrong”; “13-day streak” / “1-day streak”; with no streak the line is left out of the picture and the text. Dates by Intl: “Dec 13, 2026” in the picture, “December 13, 2026” in the text and the label. “octoday.app” never breaks.',
        'Tokens and components': 'Native bottom sheet (16.3): surface.raised, border.strong (handle). ShareCard (14.3): bg, text.primary, text.secondary, brand, brand.contrast, streak, category.<id>.fill and onFill; radius cutPaper (score paper), sm (squares), lg (preview). Text version (14.5): surface.sunken, radius lg, type body and code. Button primary L (13.1). Type title3, footnote.',
      } },
    { id: '19.2', title: 'Daily 5: five squares', variants: 'L D', screen: step(D5),
      desc: 'The same sheet for a Daily 5. The picture names the kind of quiz and the date, never a quiz number: a personalised Daily 5 has no number that means anything to the receiver (DS-03 14.3). Five squares sit in one row. Any count from 1 to 10 uses the same grid.',
      notes: {
        'Reading order': ['“Share your result”, heading', '“Drag handle”, button', '“Share image preview: Daily 5, December 13, 2026, 4 of 5, 13-day streak.”, image', 'The text version: “Octoday Daily 5, December 13, 2026: 4 of 5, 4 right and 1 wrong, on a 13-day streak. octoday.app.”', 'The line under it; “Share result”, button'],
        'Role, label, state': 'As 19.1.', 'Focus and announcements': 'As 19.1.', 'Haptics and sound': 'As 19.1.', 'Motion': 'As 19.1.', 'Reduce Motion': 'As 19.1.', 'Taps': 'As 19.1.', 'Reach and targets': 'As 19.1.',
        'Copy forms': '“4 of 5: 4 right, 1 wrong”.',
        'Tokens and components': 'As 19.1.',
      } },
    { id: '19.3', title: 'The picture is not ready, or could not be made', variants: 'L D',
      frames: [{ id: '19.3a', label: 'Light · making the picture', v: 'L', screen: step({}, { making: true }) }, { id: '19.3b', label: 'Dark · making the picture', v: 'D', screen: step({}, { making: true }) }, { id: '19.3c', label: 'Light · could not be made', v: 'L', screen: failed }, { id: '19.3d', label: 'Dark · could not be made', v: 'D', screen: failed }],
      desc: 'The sheet never waits for the picture: it opens with the text version, and a skeleton holds the picture’s place if it is not drawn within 100 ms. “Share result” works at once; tapped before the picture is ready, it sends the picture if it arrives within 3 s and the text alone if not. If the picture cannot be made, the text is offered alone (experience map D7; DS-03 14.5): the notice says what happened and what still works, and the primary’s label changes to “Share as text” so it names what it sends. Nothing asks the player to try again: the text is a complete share.',
      notes: {
        'Reading order': ['“Share your result”, heading', '“We couldn’t make the share image”, heading; “You can still share your result as text.” (while making: “Making the share image”, image)', 'The text version, read as one block', '“Share as text”, button (while making: the line under the text, then “Share result”)', '“Drag handle”, button, after the heading in both'],
        'Role, label, state': 'The skeleton is an image labelled “Making the share image”; when the picture replaces it, its label changes and nothing is announced. The notice is a heading with a line of text, not an alert: the sheet has just opened and focus is already on its title.',
        'Focus and announcements': 'As 19.1. If the picture fails while the sheet is open, the notice replaces the skeleton and is announced politely: “We couldn’t make the share image. You can still share your result as text.”',
        'Haptics and sound': 'Share as text: tap. No error haptic: nothing the player did failed.',
        'Motion': 'The skeleton pulses (opacity, slow) until the picture or the notice replaces it with a fade (opacity, base).',
        'Reduce Motion': 'The skeleton is still. The swap is a fade of 150 ms.',
        'Taps': 'As 19.1.',
        'Reach and targets': 'Share as text 380 × 56.',
        'Tokens and components': 'Skeleton (13.7): skeleton.bg, radius lg. The fallback of DS-03 14.5: type headline, callout; text.primary, text.secondary. Button primary L.',
      } },
    { id: '19.4', title: 'After “Share result”: the system share sheet', variants: 'L D', screen: step({}, { over: true }),
      desc: 'The app hands the picture file and the text to Android’s Sharesheet (on iPhone, the share sheet) and draws nothing of it: the grey sheet here is a stand-in so the flow has an end, and it never ships. When it closes, shared or cancelled, the app’s sheet closes too and the player is back on the results with “Next quiz” where it was. There is no “Shared” toast: the app cannot know what the receiving app did.',
      notes: {
        'Reading order': ['The system’s own: its preview, then its targets', 'The app’s sheet behind it is not reachable while the system sheet is open'],
        'Role, label, state': 'The system’s own. The app supplies a title for the share (“Octoday Global Daily, December 13, 2026”), the picture as a PNG file and the text version as the message.',
        'Focus and announcements': 'On return, focus goes to the “Share result” button on the results (or on Today’s card) that started the flow.',
        'Haptics and sound': 'The platform’s own.',
        'Motion': 'The platform’s own.', 'Reduce Motion': 'The platform’s own.',
        'Taps': '1 more to pick an app. 0 back to the results after sharing.',
        'Reach and targets': 'The platform’s own.',
        'Tokens and components': 'None of ours: the system share sheet (§12.1).',
      } },
    { id: '19.5', title: 'Offline', variants: 'L D', screen: step({}, { offline: true }),
      desc: 'Sharing does not need the network: the picture is drawn on the phone and the text is local, so the sheet is the same and the primary is never disabled (OFF-06). The offline banner belongs to the results behind the sheet; a result waiting to sync (RES-05) is shared as it stands, because the score on the phone is the score. The percentile is not part of the picture or the text, so nothing is missing while the rank is held.',
      notes: {
        'Reading order': ['As 19.1; the banner behind the sheet is not reachable while the sheet is open'],
        'Role, label, state': 'As 19.1.', 'Focus and announcements': 'As 19.1.', 'Haptics and sound': 'As 19.1.', 'Motion': 'As 19.1.', 'Reduce Motion': 'As 19.1.', 'Taps': 'As 19.1.', 'Reach and targets': 'As 19.1.',
        'Tokens and components': 'As 19.1, with OfflineBanner (13.5) on the results behind: banner.offline.*.',
      } },
    { id: '19.6', title: 'The picture itself, at 8 and at 5', variants: 'L D HC',
      frames: [...['L', 'D', 'HC'].map((v, k) => ({ id: `19.6${'abc'[k]}`, name: 'Global Daily, portrait', label: VN[v], v, screen: image({}) })), ...['L', 'D'].map((v, k) => ({ id: `19.6${'de'[k]}`, name: 'Daily 5, square', label: VN[v], v, screen: image({ ...D5, format: 'square' }) }))],
      desc: 'The shared file at 360 dp wide: portrait (4:5) for the Global Daily’s 8 questions, in two rows of four; square for a Daily 5, five in one row. Both formats exist for every quiz; the sheet previews portrait. No question, no answer, no category name: only the brand, the date, the kind of quiz, the score, one square per question in its category’s colour, the streak and “octoday.app”. An incorrect square is an outline with a cross, so the grid reads without colour. High contrast adds the 2 dp edges.',
      notes: {
        'Reading order': ['One image. In the app: “Share image preview: Global Daily, December 13, 2026, 6 of 8, 13-day streak.”', 'For the receiver the description travels in the text version; a share sheet carries no alt text'],
        'Role, label, state': 'Not a control. Everything inside it is hidden from the screen reader.',
        'Focus and announcements': 'None.', 'Haptics and sound': 'None.', 'Motion': 'None: a still image.', 'Reduce Motion': 'Nothing changes.', 'Taps': 'None.', 'Reach and targets': 'None.',
        'Copy forms': '“6 of 8” / “1 of 1”; “13-day streak” / “1-day streak”; “Dec 13, 2026” by Intl (en-US, medium). German “10 von 10” keeps the display size: the score paper is full width (DS-03 14.3).',
        'Tokens and components': 'ShareCard (14.3), drawn with Skia (ADR 0035). Squares: category.<id>.fill and onFill, a 2 dp text.primary edge, radius sm. Score paper: brand, brand.contrast, radius cutPaper. Type title3 800, headline, display, footnote.',
      } },
  ] });

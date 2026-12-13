import { board } from './lib.mjs';
import { screen, dailyCard, sectionTitle, turn, daily5, goal, choiceDialog } from './g-today.mjs';

const dialog = (ctx) => choiceDialog(ctx, { title: 'Daily goal', body: 'XP from every quiz counts toward your goal.', options: [['Casual', '20 XP a day'], ['Regular', '50 XP a day', true], ['Serious', '100 XP a day']] });
const picker = (ctx) => screen(ctx, { an: 0 }, [dailyCard(ctx, 'available'), sectionTitle(ctx, 'Your turn'), turn(ctx), sectionTitle(ctx, 'More for today'), daily5(ctx), goal(ctx, 0, 0)], { layer: dialog(ctx), bodyStyle: ctx.ax ? 'max-height: 560px; overflow: hidden' : '' });

board({ n: 6, file: 'ds04-06-daily-goal-picker.dc.html', title: 'Daily goal picker', short: 'Daily goal', reqs: 'XP-03, §9.1 (item 5), §12.1, A11Y-01, A11Y-03, A11Y-07',
  intro: 'A tap on the goal ring opens the platform’s single-choice dialog with the three goals of XP-03: Casual, Regular and Serious. A new player starts on Casual (PM ruling, plan question 2). Choosing a row applies it and closes the dialog; there is no primary and no Save. The same choice has a row in Settings, which is DS-07’s.',
  notDrawn: 'Loading, slow, error, offline and empty: n/a. The goal is a setting kept on the device and synced later; the dialog shows no network content and cannot fail. High contrast is met through the token check (design standards 1.2): the dialog is a native part on surface.raised with a 2 px edge.',
  rows: [
    { id: '6.1', title: 'The goal choices', variants: 'L D AX', screen: picker,
      desc: 'Today is behind the scrim. The dialog holds its title, one line that says what counts, three radio rows with the goal in XP, and Cancel. The row in force is checked and bold. After a choice the ring on Today shows the new goal at once, for example “0 of 100 XP today”, and a goal already met stays met for the day only if the XP still reaches it.',
      notes: {
        'Reading order': ['“Daily goal”, dialog title', '“XP from every quiz counts toward your goal.”', '“Casual, 20 XP a day”, radio button, not checked, 1 of 3; “Regular, 50 XP a day”, checked, 2 of 3; “Serious, 100 XP a day”, not checked, 3 of 3', '“Cancel”, button'],
        'Role, label, state': 'A native dialog; each row is a radio button whose label joins its name and its goal. State is the platform’s “checked”. Selected is shown by the filled radio and a bold label, not by colour.',
        'Focus and announcements': 'Focus starts on the checked row. On close it returns to the goal ring, which reads its new label: “Daily goal. 0 of 100 XP today.”',
        'Haptics and sound': 'The platform’s own; the app adds none.',
        'Motion': 'The platform’s own: the dialog fades and scales in over the scrim.',
        'Reduce Motion': 'The platform’s own: “Remove animations” cuts the motion. Nothing to code.',
        'Taps': '1 from Today to the dialog; 1 to choose. Cancel, the back gesture and a tap on the scrim keep the old goal.',
        'Reach and targets': 'Radio rows 56 dp high, full width of the dialog; Cancel 48 dp. At the largest size the rows grow uncapped; if the dialog reaches the platform’s maximum height, the line and the rows scroll inside it while the title and Cancel stay in view.',
        'Copy forms': '“20 XP a day”, “50 XP a day”, “100 XP a day”: the number through Intl.NumberFormat; XP has no plural form.',
        'Tokens and components': 'Native single-choice dialog (16.6): surface.raised, text.primary, text.secondary; system type (Roboto) at platform sizes. DailyGoalRing (12.4) behind it.',
      } },
  ] });

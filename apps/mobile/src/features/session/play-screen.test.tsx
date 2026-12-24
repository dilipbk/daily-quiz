import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints } from '@repo/contracts';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, fireEvent, renderHook } from '@testing-library/react-native';

// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import RootLayout, { unstable_settings } from '../../app/_layout';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, Alert, AppState, type AppStateStatus } from 'react-native';
import { KeyboardController } from 'react-native-keyboard-controller';

import TodayRoute from '../../app/(tabs)/(today)/index';
import PlayRoute from '../../app/play/[sessionId]';
import { api, setScenario } from '../../lib/api';
import { outboxStore, progressStore, queryClient } from '../../lib/api/query-client';
import { haptics } from '../../lib/haptics';
import { storage } from '../../lib/storage';
import { setFontScale } from '../../set-font-scale';
import { keyEvents, pressKey } from '../../../test-support/keys';
import { useFinished } from '../sync';
import * as send from '../sync/send';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

const focused = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
const announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const correct = jest.spyOn(haptics, 'correct').mockImplementation(() => undefined);
const wrong = jest.spyOn(haptics, 'wrong').mockImplementation(() => undefined);

const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
const enqueue = jest.spyOn(send, 'enqueue');
/** Presses a button of the alert last shown. */
const choose = (text: string) =>
  act(() => {
    const [, , buttons] = alert.mock.calls.at(-1) ?? [];
    buttons?.find((button) => button.text === text)?.onPress?.();
  });
const appListeners: ((state: AppStateStatus) => void)[] = [];
const appState = (state: AppStateStatus) =>
  act(() => {
    for (const listener of appListeners) listener(state);
  });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tap = (name: string | RegExp) => fireEvent.press(button(name));
/** A typed answer, sent with Check answer. */
const type = async (text: string) => {
  await fireEvent.changeText(screen.getByLabelText('Your answer'), text);
  await tap('Check answer');
};
/** A row moved by its accessibility action alone (A11Y-09). */
const moveRow = (start: string, actionName: 'moveUp' | 'moveDown') =>
  fireEvent(
    screen.getByRole('listitem', { name: new RegExp(`^${start}`) }),
    'accessibilityAction',
    {
      nativeEvent: { actionName },
    },
  );
/** The words the screen reader was last sent to, or at the given call. */
const landedOn = (call = -1) => {
  const [element] = focused.mock.calls.at(call) ?? [];
  const props = (element as unknown as { props: Record<string, unknown> } | undefined)?.props;
  return props?.accessibilityLabel ?? props?.children;
};
/** What the app asks an endpoint for, from here on. A change of scenario replaces the client. */
function requestsTo(endpoint: unknown) {
  const call = jest.spyOn(api, 'call');
  return () => call.mock.calls.filter(([to]) => to === endpoint).map(([, request]) => request);
}

async function launch(initialUrl = '/') {
  await renderRouter(
    {
      _layout: { unstable_settings, default: () => <RootLayout /> },
      '(tabs)/index': () => <TodayRoute />,
      'play/[sessionId]': () => <PlayRoute />,
      dev: () => null,
    },
    { initialUrl },
  );
  // The session, then its set: an answer that lands as one `act` ends waits for the next.
  await wait(20);
  await wait(20);
}

/** A right answer to each of the daily's eight questions, in order. */
const answers = [
  () => tap('Pacific Ocean'),
  () => tap('True'),
  () => tap(/^Picture 2/),
  () => type('7'),
  () => tap('5'),
  async () => {
    for (let step = 0; step < 3; step += 1) await moveRow('The Berlin Wall', 'moveDown');
    await moveRow('The Second World War', 'moveUp');
    await tap('Check answer');
  },
  () => type('Gabriel García Márquez'),
  () => tap('Tungsten'),
];

/** Play's words before the eight; a First day player has their own. */
const playEight = /^Play (today’s|your first) eight$/;
const introSaid = 'Today’s quiz. 8 questions. The first one starts in 3 seconds.';

/** Today's quiz, open on its first question once the 3-2-1 has passed (§10.2 intro). */
async function openQuiz() {
  await launch();
  await tap(playEight);
  await wait(3000 + 300);
}

beforeEach(() => {
  setFontScale(1);
  storage.set('flagOverrides', JSON.stringify({ globalDaily: true }));
  setScenario('newPlayer');
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  appListeners.length = 0;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appListeners.push(listener);
    return { remove: () => undefined };
  });
});
afterEach(async () => {
  await act(() => {
    onlineManager.setOnline(true);
    focusManager.setFocused(undefined);
  });
  queryClient.clear();
  setScenario(undefined);
  storage.remove('flagOverrides');
});

describe('playing the Daily 5 (D5-01)', () => {
  const openDaily5 = async () => {
    // On the first day Today offers only the eight (ADR 0136).
    setScenario('building');
    await launch();
    // Then the Daily 5's own session.
    await wait(20);
    await fireEvent.press(screen.getByRole('button', { name: /^Play Daily 5/ }));
    await wait(250);
    expect(landedOn()).toBe('Daily 5. 5 questions. The first one starts in 3 seconds.');
    await wait(3000 + 300);
  };

  it('plays the set its session carries, then sends it once: XP for the goal, a day for the streak', async () => {
    await openDaily5();
    expect(
      screen.getByRole('header', {
        name: 'Question 1 of 5. Geography. Which is the largest ocean on Earth?',
      }),
    ).toBeTruthy();
    const completions = requestsTo(endpoints.completeSession);
    for (const [at, answer] of answers.slice(0, 5).entries()) {
      await answer();
      await wait(750);
      await tap(at === 4 ? 'See results' : 'Next question');
      await wait(300);
    }
    expect(screen.getByRole('header', { name: 'Daily 5. 5 of 5. 100% correct.' })).toBeTruthy();
    expect(screen.getByLabelText('Streak, 3 days')).toBeTruthy();
    await tap('Back to Today');
    expect(screen).toHavePathname('/');
    await wait(250);
    // The Global Daily is untouched.
    expect(button(playEight)).toBeTruthy();
    // The fake server's figure for it: 10 for the quiz, 2 for each of its four right answers.
    expect(screen.getByText('18 XP')).toBeTruthy();
    await act(() => send.syncOutbox());
    expect(completions()).toHaveLength(1);
    expect((await renderHook(() => useFinished())).result.current).toMatchObject([
      { source: 'daily_5', sync: 'synced', xp: 30 },
    ]);
    expect(progressStore.getAllKeys()).toEqual([]);
  });

  it('counts toward the goal and the streak at once when finished offline (XP-04, STK-02)', async () => {
    await openDaily5();
    await act(() => {
      onlineManager.setOnline(false);
    });
    for (const [at, answer] of answers.slice(0, 5).entries()) {
      await answer();
      await wait(750);
      await tap(at === 4 ? 'See results' : 'Next question');
      await wait(300);
    }
    expect(screen.getByLabelText('Streak, 3 days')).toBeTruthy();
    await tap('Back to Today');
    await wait(250);
    // 10 for the quiz, 2 for each right answer and 10 for a perfect five.
    expect(screen.getByText('30 XP')).toBeTruthy();
    await act(() => {
      onlineManager.setOnline(true);
      return send.syncOutbox();
    });
    await wait(20);
    expect(screen.getByText('18 XP')).toBeTruthy();
  });

  it('keeps its answers when left midway, and continues from there (FE-29, PLAY-07)', async () => {
    await openDaily5();
    await answers[0]?.();
    await wait(750);
    await tap('Leave quiz');
    expect(alert).toHaveBeenLastCalledWith(
      'Leave quiz?',
      'Your answers are saved. You can continue this quiz until midnight.',
      expect.anything(),
      expect.anything(),
    );
    await choose('Leave quiz');
    expect(screen).toHavePathname('/');
    expect(outboxStore.getAllKeys()).toEqual([]);
    await tap('Finish Daily 5, 1 of 5 done');
    await wait(300);
    expect(screen.getByText(/^You’ve answered question 1 of 5\./)).toBeTruthy();
  });
});

describe('a daily finished on another device (DLY-01)', () => {
  it('opens its result from Today, with no time taken, and never its questions', async () => {
    setScenario('dayDone');
    await launch();
    await wait(20);
    await tap('That’s today done. See your answers');
    await wait(300);
    expect(screen.getByRole('header', { name: /^Global Daily\. 6 of 8\./ })).toBeTruthy();
    expect(screen.queryByText('Time')).toBeNull();
    expect(progressStore.getAllKeys()).toEqual([]);
  });
});

describe('playing the Global Daily (PLAY-03, PLAY-06)', () => {
  it('goes from Today through every question to the result, and back to Today (DLY-04)', async () => {
    await openQuiz();

    expect(
      screen.getByRole('header', {
        name: 'Question 1 of 8. Geography. Which is the largest ocean on Earth?',
      }),
    ).toBeTruthy();
    await tap('Pacific Ocean');
    await wait(750);
    expect(screen.getByRole('header', { name: 'Correct. Pacific Ocean.' })).toBeTruthy();
    expect(screen.getByText(/165 million square kilometres/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Source: Pacific Ocean' })).toBeTruthy();
    await tap('Next question');
    await wait(300);

    expect(screen.getByRole('header', { name: /^Question 2 of 8\. Science\./ })).toBeTruthy();
    await tap('True');
    await wait(750);
    expect(screen.getByRole('header', { name: 'Correct. True.' })).toBeTruthy();
    await tap('Next question');
    await wait(300);

    expect(
      screen.getByRole('header', { name: /^Question 3 of 8\. Nature & Animals\./ }),
    ).toBeTruthy();
    await tap(/^Picture 1/);
    await wait(750);
    expect(
      screen.getByRole('header', {
        name: 'Incorrect. The answer is Picture 2. A dolphin leaping out of the sea',
      }),
    ).toBeTruthy();
    await tap('Next question');
    await wait(300);

    expect(screen.getByRole('header', { name: /^Question 4 of 8\. Math & Logic\./ })).toBeTruthy();
    await type('8');
    await wait(750);
    expect(screen.getByRole('header', { name: 'Incorrect. The answer is 7.' })).toBeTruthy();
    await tap('Next question');
    await wait(300);

    expect(screen.getByRole('header', { name: /^Question 5 of 8\. Technology\./ })).toBeTruthy();
    await tap('4');
    await wait(750);
    expect(screen.getByRole('header', { name: 'Incorrect. The answer is 5.' })).toBeTruthy();
    await tap('Next question');
    await wait(300);

    expect(screen.getByRole('header', { name: /^Question 6 of 8\. History\./ })).toBeTruthy();
    await tap('Check answer');
    await wait(750);
    expect(
      screen.getByRole('header', {
        name: 'Incorrect. The answer is The Wright brothers make the first powered flight, The Second World War begins, Apollo 11 lands on the Moon, The Berlin Wall falls.',
      }),
    ).toBeTruthy();
    await tap('Next question');
    await wait(300);

    expect(screen.getByRole('header', { name: /^Question 7 of 8\./ })).toBeTruthy();
    await type('garcia marquez');
    await wait(750);
    // Accepted as an alias: the explanation says so, and the heading reads it (DS-04 33).
    expect(
      screen.getByRole('header', { name: 'Correct. The full answer is Gabriel García Márquez.' }),
    ).toBeTruthy();
    expect(screen.getByText('The full answer is Gabriel García Márquez.')).toBeTruthy();
    await tap('Next question');
    await wait(300);

    await tap('Tungsten');
    await wait(750);
    await tap('See results');
    const score = 'Global Daily. 4 of 8. 50% correct.';
    expect(screen.getByRole('header', { name: score })).toBeTruthy();
    await wait(250);
    expect(landedOn()).toBe(score);
    expect(screen.getByLabelText('Streak, 1 day')).toBeTruthy();
    // Each result is said where focus lands, never announced (A11Y-02).
    expect(announced).not.toHaveBeenCalled();
    expect(correct).toHaveBeenCalledTimes(4);
    expect(wrong).toHaveBeenCalledTimes(4);

    await tap('Back to Today');
    expect(screen).toHavePathname('/');
    expect(screen.getByText('4 of 8')).toBeTruthy();
    await wait(250);
    expect(landedOn()).toBe('4 of 8. See your answers');

    // Leaving Today once it is read turns the result into the countdown.
    await wait(250);
    await act(() => {
      router.navigate('/dev');
    });
    await act(() => {
      router.back();
    });
    expect(screen.getByText('4 of 8 today')).toBeTruthy();
    expect(screen.getByText(/^Next eight in /)).toBeTruthy();
    await tap('4 of 8 today. See your answers');
    expect(screen.getByRole('header', { name: score })).toBeTruthy();
  });

  it('opens the result of a finished daily, never its questions again (DLY-04)', async () => {
    await openQuiz();
    for (const [at, answer] of answers.entries()) {
      await answer();
      await wait(750);
      await tap(at === answers.length - 1 ? 'See results' : 'Next question');
      await wait(300);
    }
    await tap('Back to Today');
    await act(() => {
      router.navigate(`/play/session-${new Date().toLocaleDateString('sv')}`);
    });
    expect(
      screen.getByRole('header', { name: 'Global Daily. 8 of 8. 100% correct.' }),
    ).toBeTruthy();
  });

  it('times the whole quiz, and credits the day it was finished on (STK-03)', async () => {
    const today = new Date().toLocaleDateString('sv');
    await openQuiz();
    for (const [at, answer] of answers.entries()) {
      await wait(10_000);
      await answer();
      await wait(750);
      // Midnight passes between two questions.
      if (at === 4) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        jest.setSystemTime(tomorrow);
      }
      await tap(at === answers.length - 1 ? 'See results' : 'Next question');
      await wait(300);
    }
    // Eight questions of about 10 seconds each, not the first one's 10.
    expect(screen.getByLabelText(/^Time, 1 minute, 2\d seconds$/)).toBeTruthy();
    const tomorrow = new Date().toLocaleDateString('sv');
    const [kept] = (await renderHook(useFinished)).result.current;
    expect(kept).toMatchObject({ date: today, creditedDate: tomorrow, domain: 'geography' });
  });

  it('shows the result in words on the tiles, and takes no second answer (A11Y-05)', async () => {
    await openQuiz();
    await tap('Atlantic Ocean');
    expect(screen.getByRole('button', { name: 'Atlantic Ocean', selected: true })).toBeTruthy();
    expect(screen.getAllByRole('button', { disabled: true })).toHaveLength(4);
    await tap('Pacific Ocean');
    await wait(150);
    expect(button('Incorrect, your answer. Atlantic Ocean.')).toBeTruthy();
    expect(button('Correct answer. Pacific Ocean.')).toBeTruthy();
    expect(screen.getByText('Incorrect')).toBeTruthy();
    expect(screen.getByText('Correct answer')).toBeTruthy();
  });

  it('sends the screen reader to each question, then once to its result (A11Y-02)', async () => {
    await openQuiz();
    expect(landedOn()).toMatch(/^Question 1 of 8\./);
    await tap('Pacific Ocean');
    await wait(1000);
    expect(landedOn()).toBe('Correct. Pacific Ocean.');
    // Each result is said where focus lands, never announced (A11Y-02).
    expect(announced).not.toHaveBeenCalled();
    await tap('Next question');
    await wait(250);
    expect(landedOn()).toMatch(/^Question 2 of 8\./);
    // The intro's heading (DS-04 7.5), question 1, its result, question 2.
    expect(focused).toHaveBeenCalledTimes(4);
    expect(landedOn(0)).toBe(introSaid);
  });

  it('scrolls answers too tall to pin with their question, until the next one (A11Y-03)', async () => {
    const layout = { nativeEvent: { layout: { height: 1200 } } };
    await openQuiz();
    await fireEvent(screen.getByTestId('pinned-answers'), 'layout', layout);
    expect(screen.queryByTestId('pinned-answers')).toBeNull();
    await tap('Pacific Ocean');
    await wait(750);
    await tap('Next question');
    expect(screen.getByTestId('pinned-answers')).toBeTruthy();
  });

  it('keeps the layout a question arrived with while its result shows', async () => {
    const layout = { nativeEvent: { layout: { height: 1200 } } };
    await openQuiz();
    await tap('Atlantic Ocean');
    await wait(150);
    await fireEvent(screen.getByTestId('pinned-answers'), 'layout', layout);
    expect(screen.getByTestId('pinned-answers')).toBeTruthy();
  });

  it('a double tap on Next question does not answer the next one (PLAY-03)', async () => {
    await openQuiz();
    await tap('Pacific Ocean');
    await wait(750);
    await tap('Next question');
    // The last answer lies where the button was.
    await tap('False');
    await wait(249);
    await tap('False');
    await wait(1000);
    expect(screen.getByRole('header', { name: /^Question 2 of 8\./ })).toBeTruthy();
    expect(button('False')).toBeEnabled();
    expect(wrong).not.toHaveBeenCalled();
  });

  it('takes an answer 250 ms after its question arrives', async () => {
    await openQuiz();
    await tap('Pacific Ocean');
    await wait(750);
    await tap('Next question');
    await wait(250);
    await tap('True');
    expect(screen.getByRole('button', { name: 'True', selected: true })).toBeTruthy();
  });

  it('a double tap on Play opens one quiz', async () => {
    await launch();
    const play = button(playEight);
    await fireEvent.press(play);
    await wait(60);
    await fireEvent.press(play);
    await wait(300);
    expect(screen).toHavePathname(`/play/session-${new Date().toLocaleDateString('sv')}`);
    await act(() => {
      router.back();
    });
    expect(screen).toHavePathname('/');
  });

  it('keeps its place when the cache is dropped, as for a new player', async () => {
    await openQuiz();
    await tap('Pacific Ocean');
    await wait(750);
    await tap('Next question');
    // Changing the scenario drops the cache, and the answer to a new request takes 7 s.
    await act(() => {
      setScenario('slowNetwork');
    });
    await wait(1000);
    expect(screen.getByRole('header', { name: /^Question 2 of 8\./ })).toBeTruthy();
    // Anything that draws the screen again must not look the session up again.
    await act(() => {
      router.setParams({ again: '1' });
    });
    await wait(20_000);
    expect(screen.getByRole('header', { name: /^Question 2 of 8\./ })).toBeTruthy();
  });

  it("asks for the new day's session when the app returns after midnight", async () => {
    const requests = requestsTo(endpoints.createSession);
    await launch();
    await act(() => {
      focusManager.setFocused(false);
    });
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    jest.setSystemTime(tomorrow);
    await act(() => {
      focusManager.setFocused(true);
    });
    await wait(20);
    // Swedish writes a date the ISO way.
    const date = tomorrow.toLocaleDateString('sv');
    expect(requests().at(-1)).toMatchObject({ body: { date } });
  });

  it("plays the questions of its session's date", async () => {
    const requests = requestsTo(endpoints.getGlobalDailySet);
    await openQuiz();
    const date = new Date().toLocaleDateString('sv');
    expect(requests()).toEqual([{ params: { date, contentVersion: expect.any(String) } }]);
  });

  it.each([
    [1, false],
    [3.2, true],
  ])('at font scale %s the answers scroll with the question: %s (ADR 0115)', async (scale, one) => {
    setFontScale(scale);
    await openQuiz();
    const page = screen.getByTestId('question-page');
    expect(JSON.stringify(page.toJSON()).includes('Pacific Ocean')).toBe(one);
    await tap('Pacific Ocean');
    await wait(750);
    expect(JSON.stringify(page.toJSON())).not.toContain('Next question');
  });

  it('lets a tap on the answers count while the keyboard is up, not only close it (DS-04)', async () => {
    setFontScale(3.2);
    await openQuiz();
    expect(screen.getByTestId('question-page').props.keyboardShouldPersistTaps).toBe('handled');
  });
});

describe('the keys on a question (§9.2, A11Y-11)', () => {
  const question = (n: number) =>
    screen.getByRole('header', { name: new RegExp(`^Question ${String(n)} of 8`) });

  it('Enter goes on only from the explanation, and Esc leaves', async () => {
    await openQuiz();
    await pressKey('Enter');
    await wait(750);
    expect(question(1)).toBeTruthy();
    await tap('Pacific Ocean');
    await wait(750);
    await pressKey('Enter');
    await wait(300);
    expect(question(2)).toBeTruthy();
    await pressKey('Escape');
    await pressKey('Escape');
    expect(alert).toHaveBeenCalledTimes(1);
    await choose('Leave quiz');
    expect(screen).toHavePathname('/');
  });

  it('takes the key focus back as each explanation shows', async () => {
    const { startListening, stopListening } = keyEvents();
    await openQuiz();
    expect(stopListening).not.toHaveBeenCalled();
    await tap('Pacific Ocean');
    await wait(750);
    expect(stopListening).toHaveBeenCalledTimes(1);
    expect(startListening).toHaveBeenCalledTimes(1);
    // A second start without a stop would leave the first listener's view behind.
    expect(stopListening.mock.invocationCallOrder[0]).toBeLessThan(
      startListening.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it('closes the keyboard as the explanation shows, while the field is still there to let it go (DS-04 decision 32)', async () => {
    await openQuiz();
    for (const answer of ['Pacific Ocean', 'True', /^Picture 2/]) {
      await tap(answer);
      await wait(750);
      await tap('Next question');
      await wait(300);
    }
    const fieldAtDismiss: boolean[] = [];
    const dismiss = jest.mocked(KeyboardController.dismiss).mockClear();
    dismiss.mockImplementation(() => {
      fieldAtDismiss.push(
        screen.queryByLabelText('Your answer', { includeHiddenElements: true }) !== null,
      );
      return Promise.resolve();
    });
    await type('7');
    await wait(700);
    expect(dismiss).not.toHaveBeenCalled();
    await wait(50);
    expect(screen.getByRole('button', { name: 'Next question' })).toBeTruthy();
    // Android hides the keyboard only from the field that holds it.
    expect(fieldAtDismiss).toEqual([true]);
  });

  it('does not listen while a screen reader runs, as its view would be a stop', async () => {
    const reader = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    const { useKeyEventListener, startListening } = keyEvents();
    await openQuiz();
    expect(useKeyEventListener.mock.lastCall?.[1]).toMatchObject({ listenOnMount: false });
    await tap('Pacific Ocean');
    await wait(750);
    expect(startListening).not.toHaveBeenCalled();
    reader.mockRestore();
  });
});

describe('when there is no quiz to show (OFF-06)', () => {
  it('a slow set shows that Octo waits, then says so', async () => {
    setScenario('slowNetwork');
    await launch();
    expect(screen.getByText('Octo is fetching your questions')).toBeTruthy();
    await wait(6000);
    expect(screen.getByText('Still loading. You can wait or try again')).toBeTruthy();
    // The guest, the session, then its set: 7 s each.
    await wait(14_000);
    expect(await screen.findByRole('button', { name: playEight }, { timeout: 7000 })).toBeTruthy();
  });

  it('a server error offers Try again, which works once the server does', async () => {
    setScenario('serverErrors');
    await launch();
    expect(screen.getByText('Today didn’t load')).toBeTruthy();
    setScenario('newPlayer');
    await tap('Try again');
    await wait(20);
    expect(button(playEight)).toBeTruthy();
  });

  it('slow questions can be left while they load', async () => {
    await launch();
    const session = queryClient.getQueriesData({ queryKey: ['session'] });
    setScenario('slowNetwork');
    for (const [key, data] of session) queryClient.setQueryData(key, data);
    await tap(playEight);
    await wait(20);
    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeTruthy();
    await tap('Leave quiz');
    expect(screen).toHavePathname('/');
  });

  it('the questions fail on their own: the play screen says so and closes', async () => {
    await launch();
    const session = queryClient.getQueriesData({ queryKey: ['session'] });
    setScenario('serverErrors');
    for (const [key, data] of session) queryClient.setQueryData(key, data);
    await tap(playEight);
    await wait(20);
    expect(screen.getByText("We couldn't load this quiz")).toBeTruthy();
    await tap('Close');
    expect(screen).toHavePathname('/');
  });

  it('offline says what is needed', async () => {
    onlineManager.setOnline(false);
    await launch();
    expect(screen.getByText('Connect to get today’s eight')).toBeTruthy();
  });

  it('an id this device never asked for has a way out', async () => {
    await launch('/play/session-9999');
    expect(screen.getByText("We couldn't load this quiz")).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    await tap('Close');
    expect(screen).toHavePathname('/');
  });
});

describe('the globalDaily flag (roadmap §7)', () => {
  it('off, Today is the placeholder and a link to a quiz goes there', async () => {
    storage.remove('flagOverrides');
    await launch('/play/session-0001');
    expect(screen).toHavePathname('/');
    expect(screen.getByText('This screen is on its way.')).toBeTruthy();
  });
});

const today = () => new Date().toLocaleDateString('sv');
/** Answers the first `count` questions, and goes on to the next. */
async function answerFirst(count: number) {
  for (const answer of answers.slice(0, count)) {
    await answer();
    await wait(750);
    await tap('Next question');
    await wait(300);
  }
}
/** Resume quiz, then the cover's fade and the 250 ms before an answer counts. */
async function resume() {
  await tap('Resume quiz');
  await wait(600);
}
const coverLine = (line: string) => screen.getByText(line);
const questionShown = (at: number) =>
  screen.queryByRole('header', { name: new RegExp(`^Question ${String(at)} of 8\\.`) });

describe('pausing and Leave quiz (§10.2 paused, PLAY-07, DS-04 boards 14 and 15)', () => {
  it('covers the question when the app goes to the background, and Resume quiz brings it back (14.1)', async () => {
    await openQuiz();
    await wait(4000);
    await appState('background');
    expect(screen.getByRole('header', { name: 'Quiz paused' })).toBeTruthy();
    coverLine('You’re on question 1 of 8. The timer is stopped at 16 seconds.');
    await wait(400);
    expect(landedOn()).toBe('Quiz paused');
    // Out of the screen reader's reach under the cover.
    expect(questionShown(1)).toBeNull();
    await appState('active');
    await wait(60_000);
    expect(screen.getByRole('header', { name: 'Quiz paused' })).toBeTruthy();
    await resume();
    expect(screen.queryByRole('header', { name: 'Quiz paused' })).toBeNull();
    expect(questionShown(1)).toBeTruthy();
    await wait(16_500);
    expect(screen.getByRole('header', { name: /^Time’s up/ })).toBeTruthy();
  });

  it('pauses behind Leave quiz, and Keep playing resumes (DS-04 ruling 4, decision 13)', async () => {
    await openQuiz();
    focused.mockClear();
    await tap('Leave quiz');
    // The alert has the screen reader, not the cover behind it.
    await wait(400);
    expect(focused).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(
      'Leave quiz?',
      'Your answers are saved. You can continue this quiz until midnight.',
      [
        expect.objectContaining({ text: 'Keep playing', style: 'cancel' }),
        expect.objectContaining({ text: 'Leave quiz', style: 'default' }),
      ],
      expect.objectContaining({ cancelable: true }),
    );
    expect(screen.getByRole('header', { name: 'Quiz paused' })).toBeTruthy();
    await choose('Keep playing');
    await wait(600);
    expect(questionShown(1)).toBeTruthy();
    expect(screen).toHavePathname(`/play/session-${today()}`);
  });

  it('says the explanation waits when it paused on one (14.3)', async () => {
    await openQuiz();
    await answers[0]?.();
    await wait(750);
    await appState('background');
    coverLine('You’ve answered question 1 of 8. Its explanation is waiting for you.');
    await wait(400);
    focused.mockClear();
    await resume();
    await wait(400);
    expect(button('Next question')).toBeTruthy();
    // One landing, on the verdict, not on the question above it too.
    expect(focused).toHaveBeenCalledTimes(1);
  });

  it('keeps the answers when it leaves, and Today continues the quiz paused from the disk (DLY-04, 14.2)', async () => {
    await openQuiz();
    await answerFirst(2);
    await wait(5000);
    await tap('Leave quiz');
    await choose('Leave quiz');
    const startedAt = saved().startedAt;
    expect(startedAt).toBeLessThanOrEqual(Date.now());
    expect(screen).toHavePathname('/');
    expect(screen.getByText(/^Two right so far\. /)).toBeTruthy();

    // The quiz's machine is gone with its screen: it restores from the disk, as after a kill.
    await tap('Continue at question 3');
    await wait(300);
    coverLine(
      'You’re on question 3 of 8. Your answers are saved, and the timer is stopped at 25 seconds.',
    );
    expect(screen.getByLabelText('Question 3 of 8. 2 correct, 0 incorrect.')).toBeTruthy();
    await resume();
    expect(questionShown(3)).toBeTruthy();
    // Its completion says when it began, not when it was continued.
    expect(saved().startedAt).toBe(startedAt);
    for (const answer of answers.slice(2)) {
      await answer();
      await wait(750);
      await tap(answer === answers.at(-1) ? 'See results' : 'Next question');
      await wait(300);
    }
    expect(
      screen.getByRole('header', { name: 'Global Daily. 8 of 8. 100% correct.' }),
    ).toBeTruthy();
    expect(progressStore.getAllKeys()).toEqual([]);
    const { completion } = JSON.parse(outboxStore.getString(`session-${today()}`) ?? '{}') as {
      completion: { startedAt: string };
    };
    expect(completion.startedAt).toBe(new Date(startedAt).toISOString());
  });

  it('leaves a daily that closed at midnight for good, after saying so (DS-04 15.4, ruling 14)', async () => {
    await openQuiz();
    await answerFirst(1);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    jest.setSystemTime(tomorrow);
    await tap('Leave quiz');
    expect(alert).toHaveBeenLastCalledWith(
      'Leave quiz?',
      'This quiz closed at midnight. If you leave now, you can’t continue it.',
      [
        expect.objectContaining({ text: 'Keep playing' }),
        expect.objectContaining({ text: 'Leave quiz', style: 'destructive' }),
      ],
      expect.anything(),
    );
    await choose('Leave quiz');
    expect(progressStore.getAllKeys()).toEqual([]);
  });
});

/** The daily's saved progress. */
const saved = () =>
  JSON.parse(progressStore.getString(`session-${today()}`) ?? 'null') as { startedAt: number };

describe('a saved progress that no longer fits the set', () => {
  it('starts the quiz again instead of opening on nothing', async () => {
    await launch();
    progressStore.set(
      `session-${today()}`,
      JSON.stringify({
        v: 1,
        sessionId: `session-${today()}`,
        date: today(),
        startedAt: Date.now(),
        timer: 'standard',
        index: 40,
        phase: 'presenting',
        answers: [],
        openMs: 0,
        pausedMs: 0,
        savedAt: Date.now(),
      }),
    );
    await act(() => {
      router.navigate(`/play/session-${today()}`);
    });
    await wait(3300);
    expect(questionShown(1)).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Quiz paused' })).toBeNull();
  });
});

/** Every outbox record, as written. */
const outbox = () => outboxStore.getAllKeys().map((key) => outboxStore.getString(key));

describe('a daily replayed for practice (DLY-03, ADR 0125)', () => {
  it('does not play a daily not finished here', async () => {
    await launch();
    await act(() => {
      router.navigate(`/play/session-${today()}?replay=1`);
    });
    await wait(3300);
    expect(questionShown(1)).toBeNull();
    expect(screen.getByText("We couldn't load this quiz")).toBeTruthy();
    expect(progressStore.getAllKeys()).toEqual([]);
  });

  async function finishDaily() {
    await openQuiz();
    for (const answer of answers) {
      await answer();
      await wait(750);
      await tap(answer === answers.at(-1) ? 'See results' : 'Next question');
      await wait(300);
    }
    await tap('Back to Today');
    const kept = outbox();
    expect(enqueue).toHaveBeenCalledTimes(1);
    enqueue.mockClear();
    await act(() => {
      router.navigate(`/play/session-${today()}?replay=1`);
    });
    await wait(3300);
    return kept;
  }

  it('saves nothing and sends nothing, and shows its result once (done-when)', async () => {
    const kept = await finishDaily();
    expect(questionShown(1)).toBeTruthy();
    await tap('Indian Ocean');
    await wait(750);
    await tap('Next question');
    await wait(300);
    await appState('background');
    expect(progressStore.getAllKeys()).toEqual([]);
    await resume();
    for (const answer of answers.slice(1)) {
      await answer();
      await wait(750);
      await tap(answer === answers.at(-1) ? 'See results' : 'Next question');
      await wait(300);
    }
    expect(screen.getByRole('header', { name: 'Global Daily. 7 of 8. 88% correct.' })).toBeTruthy();
    expect(progressStore.getAllKeys()).toEqual([]);
    expect(outbox()).toEqual(kept);
    expect(enqueue).not.toHaveBeenCalled();
    await tap('Back to Today');
    await act(() => {
      router.navigate(`/play/session-${today()}`);
    });
    expect(
      screen.getByRole('header', { name: 'Global Daily. 8 of 8. 100% correct.' }),
    ).toBeTruthy();
  });

  it('ends when it is left midway, with nothing kept (15.3)', async () => {
    const kept = await finishDaily();
    await answerFirst(2);
    await tap('Leave quiz');
    expect(alert).toHaveBeenLastCalledWith(
      'Leave quiz?',
      'Your practice answers won’t be saved. Practice doesn’t change your daily score or your streak.',
      [
        expect.objectContaining({ text: 'Keep playing' }),
        expect.objectContaining({ text: 'Leave quiz', style: 'destructive' }),
      ],
      expect.anything(),
    );
    await choose('Leave quiz');
    expect(screen).toHavePathname('/');
    expect(progressStore.getAllKeys()).toEqual([]);
    expect(outbox()).toEqual(kept);
    expect(enqueue).not.toHaveBeenCalled();
  });
});

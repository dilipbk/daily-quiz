import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints } from '@repo/contracts';
import { usernameTakenFixture } from '@repo/contracts/fixtures';
import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import RootLayout, { unstable_settings } from '../../app/_layout';
import { renderRouter, screen } from 'expo-router/testing-library';

import TodayRoute from '../../app/(tabs)/(today)/index';
import UsernameRoute from '../../app/username';
import { api, setScenario } from '../../lib/api';
import { ApiError } from '../../lib/api/api-error';
import { queryClient } from '../../lib/api/query-client';
import { storage } from '../../lib/storage';
import { setFontScale } from '../../set-font-scale';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

const announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const field = () => screen.getByLabelText('New username');
const save = () => screen.getByRole('button', { name: 'Save username' });
const typeName = async (name: string) => {
  await fireEvent.changeText(field(), name);
  // The check waits 500 ms after the last key; its answer lands as the next `act` ends.
  await wait(500);
  await wait(20);
};
/** Answers one endpoint's calls with `answer` and passes every other through. */
function failing(endpoint: unknown, answer: () => Promise<never>) {
  const call = api.call.bind(api);
  jest
    .spyOn(api, 'call')
    .mockImplementation((to, ...rest) => (to === endpoint ? answer() : call(to, ...rest)));
}
const refusal = (code: string) => () => Promise.reject(new ApiError(code, code));

async function open() {
  await renderRouter(
    {
      _layout: { unstable_settings, default: () => <RootLayout /> },
      '(tabs)/index': () => <TodayRoute />,
      username: () => <UsernameRoute />,
    },
    { initialUrl: '/username' },
  );
  await wait(20);
}

beforeEach(() => {
  setFontScale(1);
  storage.set('flagOverrides', JSON.stringify({ globalDaily: true }));
  setScenario('newPlayer');
  jest.clearAllMocks();
});
afterEach(async () => {
  jest.restoreAllMocks();
  await act(() => {
    onlineManager.setOnline(true);
  });
  queryClient.clear();
  setScenario(undefined);
  storage.remove('flagOverrides');
});

describe('the username screen (DS-05 board 11, ONB-07)', () => {
  it('shows the name now, and saves an available one only (11.1 to 11.3)', async () => {
    await open();
    expect(screen.getByLabelText('Your username now: QuietFalcon42')).toBeTruthy();
    expect(
      screen.getByText('Others see this on challenges. 3 to 20 letters, numbers or underscores.'),
    ).toBeTruthy();
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
    expect(save().props.accessibilityHint).toBe('Choose an available name to save.');

    await fireEvent.changeText(field(), 'SamR');
    expect(screen.getByText('Checking…')).toBeTruthy();
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
    await wait(500);
    await wait(20);
    expect(screen.getByText('Available')).toBeTruthy();
    expect(announced).toHaveBeenCalledWith('Available');
    expect(save().props.accessibilityState).toMatchObject({ disabled: false });

    await fireEvent.press(save());
    await wait(20);
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Username saved')).toBeTruthy();
    expect(queryClient.getQueryData(['profile'])).toMatchObject({
      username: 'SamR',
      usernameChosen: true,
    });
  });

  it('offers other names for a taken one, and a tap checks it (11.4)', async () => {
    await open();
    await typeName('Sam');
    const taken = 'Someone already has this name. Try another, or pick one below.';
    expect(screen.getByText(taken)).toBeTruthy();
    expect(announced).toHaveBeenCalledWith(taken);
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('Try one of these')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'SamRivera_7' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'SamQuizzes' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Sam_R' }));
    expect(field().props.value).toBe('Sam_R');
    await wait(500);
    await wait(20);
    expect(screen.getByText('Available')).toBeTruthy();
    expect(screen.queryByText('Try one of these')).toBeNull();
  });

  it('refuses a name the filter stops, without suggestions (11.5)', async () => {
    await open();
    await typeName('Sam_xx');
    expect(screen.getByText('This name can’t be used. Try a different one.')).toBeTruthy();
    expect(screen.queryByText('Try one of these')).toBeNull();
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('checks nothing until the name follows the rules', async () => {
    await open();
    await typeName('ab');
    expect(screen.queryByText('Checking…')).toBeNull();
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
    await typeName('QuietFalcon42');
    expect(screen.queryByText('Checking…')).toBeNull();
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('lets a name it couldn’t check be saved, and checks it then (11.6a)', async () => {
    failing(endpoints.checkUsername, refusal('service_unavailable'));
    await open();
    await typeName('SamR');
    expect(
      screen.getByText('We couldn’t check this name. It’s checked again when you save.'),
    ).toBeTruthy();
    expect(save().props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('gives up on a check after 10 seconds (11.6a)', async () => {
    failing(endpoints.checkUsername, () => new Promise(() => undefined));
    await open();
    await fireEvent.changeText(field(), 'SamR');
    await wait(500);
    await wait(9_900);
    expect(screen.getByText('Checking…')).toBeTruthy();
    await wait(200);
    expect(
      screen.getByText('We couldn’t check this name. It’s checked again when you save.'),
    ).toBeTruthy();
  });

  it('keeps the name and says so when the save fails (11.6b)', async () => {
    failing(endpoints.updateProfile, refusal('service_unavailable'));
    await open();
    await typeName('SamR');
    await fireEvent.press(save());
    await wait(20);
    expect(screen).toHavePathname('/username');
    expect(field().props.value).toBe('SamR');
    expect(screen.getByText('We couldn’t save your username. Try again.')).toBeTruthy();
    expect(screen.getByText('Available')).toBeTruthy();
  });

  it('offers other names when the name was taken since its check', async () => {
    let saved = false;
    const call = api.call.bind(api);
    jest.spyOn(api, 'call').mockImplementation((to, ...rest) => {
      if (to === endpoints.updateProfile) {
        saved = true;
        return refusal('username_taken')();
      }
      if (to === endpoints.checkUsername && saved) return Promise.resolve(usernameTakenFixture);
      return call(to, ...rest);
    });
    await open();
    await typeName('SamR');
    await fireEvent.press(save());
    await wait(20);
    expect(screen.getByRole('button', { name: 'Sam_R' })).toBeTruthy();
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('shows the filter’s answer when the save is refused', async () => {
    failing(endpoints.updateProfile, refusal('username_not_allowed'));
    await open();
    await typeName('SamR');
    await fireEvent.press(save());
    await wait(20);
    expect(screen.getByText('This name can’t be used. Try a different one.')).toBeTruthy();
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('waits for the connection offline (11.7)', async () => {
    await open();
    await act(() => {
      onlineManager.setOnline(false);
    });
    expect(screen.getByText('You can change your username when you’re back online.')).toBeTruthy();
    expect(field().props.editable).toBe(false);
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
  });
});

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, fireEvent } from '@testing-library/react-native';

// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import RootLayout from '../../app/_layout';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { NetworkState } from 'expo-network';
import { AccessibilityInfo, AppState, Pressable, type AppStateStatus } from 'react-native';

import { fakeTransport } from '../../mocks/fake-transport';
import type { Transport } from '../../lib/api/http-transport';
import { api } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { OfflineNotice } from './offline-notice';

const mockSecrets = new Map<string, string>();
const mockAnswer = jest.fn<Transport>();

type Listener = (state: NetworkState) => void;
jest.mock('expo-network', () => {
  const listeners = new Set<Listener>();
  return {
    addNetworkStateListener: (listener: Listener) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
    getNetworkStateAsync: () => new Promise(() => undefined),
    emit: (state: NetworkState) => {
      for (const listener of listeners) listener(state);
    },
  };
});
jest.mock('expo-secure-store', () => ({
  getItemAsync: (key: string) => Promise.resolve(mockSecrets.get(key) ?? null),
  setItemAsync: (key: string, value: string) => Promise.resolve(void mockSecrets.set(key, value)),
  deleteItemAsync: (key: string) => Promise.resolve(void mockSecrets.delete(key)),
}));
jest.mock('../../lib/api/http-transport', () => ({
  httpTransport: (): Transport => (request) => mockAnswer(request),
}));

const announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const onPress = jest.fn();
let appState: (state: AppStateStatus) => void = () => undefined;

const strip = { name: /^Offline/ };
const guestCalls = () =>
  mockAnswer.mock.calls.filter(([{ endpoint }]) => endpoint.id === 'auth.guest').length;
/** What the device says of its connection. `reaches` is whether a request gets an answer. */
let reaches = true;
const connection = (isConnected: boolean, reachable = isConnected) =>
  act(async () => {
    reaches = reachable;
    jest.requireMock<{ emit: Listener }>('expo-network').emit({ isConnected });
    await jest.advanceTimersByTimeAsync(20);
  });

// The router's testing library turns fake timers on.
const settle = () => act(() => jest.advanceTimersByTimeAsync(20));

/** The root layout over a screen that shows the strip twice, above a control. */
async function launch() {
  await renderRouter(
    {
      _layout: () => <RootLayout />,
      '(tabs)/index': () => (
        <>
          <OfflineNotice />
          <OfflineNotice detail="The daily is on this device." />
          <Pressable accessibilityRole="button" accessibilityLabel="Play" onPress={onPress} />
        </>
      ),
      dev: () => null,
    },
    { initialUrl: '/' },
  );
  await settle();
}

beforeEach(() => {
  mockSecrets.clear();
  mockAnswer.mockReset();
  const server = fakeTransport();
  reaches = true;
  mockAnswer.mockImplementation((request) =>
    reaches ? server(request) : Promise.reject(new TypeError('offline')),
  );
  announced.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState = listener;
    return { remove: () => undefined };
  });
});
afterEach(async () => {
  await api.forget({ guest: true });
  onlineManager.setOnline(true);
  queryClient.clear();
  jest.useRealTimers();
});

describe('the guest at launch (ONB-02)', () => {
  it('ONB-02: a first launch makes one guest, and a return to the app no other', async () => {
    await launch();
    expect(guestCalls()).toBe(1);
    await act(async () => {
      appState('background');
      expect(focusManager.isFocused()).toBe(false);
      appState('active');
      expect(focusManager.isFocused()).toBe(true);
      await Promise.resolve();
    });
    expect(guestCalls()).toBe(1);
    expect(screen.getByRole('button', { name: 'Play' })).toBeOnTheScreen();
  });

  it('ONB-02: a first launch offline renders, keeps its credential, and makes its one guest on reconnection', async () => {
    reaches = false;
    await launch();
    await connection(false);
    expect(screen.getByRole('button', { name: 'Play' })).toBeOnTheScreen();
    expect(mockSecrets.get('auth-session')).toBeUndefined();
    const credential = mockSecrets.get('device-credential');
    expect(credential).toBeDefined();

    // Android out of airplane mode: cellular first, with no route yet, then Wi-Fi.
    await connection(true, false);
    expect(mockSecrets.get('auth-session')).toBeUndefined();
    mockAnswer.mockClear();
    await connection(true);
    await connection(true);
    expect(guestCalls()).toBe(1);
    expect(mockSecrets.get('auth-session')).toContain('player-0001');
    expect(mockSecrets.get('device-credential')).toBe(credential);
  });
});

describe('the offline strip (OFF-06, DS-03 13.5)', () => {
  it('OFF-06: going offline announces once, whatever number of strips is mounted', async () => {
    await launch();
    expect(screen.queryByLabelText(strip.name)).toBeNull();

    await connection(false);
    expect(screen.getAllByLabelText(strip.name)).toHaveLength(2);
    expect(announced.mock.calls).toEqual([['Offline. Your answers are saved on this device.']]);

    await connection(true);
    expect(screen.queryByLabelText(strip.name)).toBeNull();
    expect(announced).toHaveBeenCalledTimes(1);
  });

  it('OFF-06: a control under the strip still responds, and a screen can say its own sentence', async () => {
    await launch();
    await connection(false);
    expect(screen.getByLabelText('Offline. The daily is on this device.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(announced).toHaveBeenCalledTimes(1);
  });
});

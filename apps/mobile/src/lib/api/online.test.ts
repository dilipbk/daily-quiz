import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import * as Network from 'expo-network';

import { useOnline } from './online';

jest.mock('expo-network', () => ({
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
  getNetworkStateAsync: jest.fn(() => Promise.resolve({})),
}));

const listener = () => {
  const call = jest.mocked(Network.addNetworkStateListener).mock.lastCall;
  if (!call) throw new Error('Nothing listens to the network.');
  return call[0];
};

/** A launch in this state: the last subscriber to leave makes the module ask again. */
async function launchAt(launchState: Promise<Network.NetworkState>) {
  await (await renderHook(() => useOnline())).unmount();
  jest.mocked(Network.getNetworkStateAsync).mockReturnValueOnce(launchState);
  const view = await renderHook(() => useOnline());
  await act(async () => {
    await launchState.catch(() => undefined);
  });
  return view;
}

afterEach(() => {
  listener()({ isConnected: true });
});

describe('offline detection (OFF-06, ADR 0122)', () => {
  it.each<[boolean, Network.NetworkState]>([
    [false, { isConnected: false }],
    [true, { isConnected: true, isInternetReachable: false }],
    [true, { isInternetReachable: false }],
    [true, {}],
  ])('OFF-06: online is %s for %j, at launch and later', async (online, state) => {
    const atLaunch = await launchAt(Promise.resolve(state));
    expect(atLaunch.result.current).toBe(online);
    await atLaunch.unmount();
    const later = await launchAt(Promise.resolve({ isConnected: !online }));
    await act(() => {
      listener()(state);
    });
    expect(later.result.current).toBe(online);
  });

  it('a change that arrives before the launch state wins over it', async () => {
    let launchState: (state: Network.NetworkState) => void = () => undefined;
    const pending = new Promise<Network.NetworkState>((resolve) => {
      launchState = resolve;
    });
    await (await renderHook(() => useOnline())).unmount();
    jest.mocked(Network.getNetworkStateAsync).mockReturnValueOnce(pending);
    const { result } = await renderHook(() => useOnline());
    await act(async () => {
      listener()({ isConnected: false });
      launchState({ isConnected: true });
      await pending;
    });
    expect(result.current).toBe(false);
  });

  it('a state that cannot be read counts as online', async () => {
    const { result } = await launchAt(Promise.reject(new Error('no permission')));
    expect(result.current).toBe(true);
  });
});

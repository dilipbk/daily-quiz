import { onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

// Offline is `isConnected === false` and nothing else: `isInternetReachable` is also false where
// requests can succeed (ADR 0122). The web keeps TanStack Query's own listener.
if (Platform.OS !== 'web') {
  onlineManager.setEventListener((setOnline) => {
    let told = false;
    const tell = ({ isConnected }: Network.NetworkState) => {
      told = true;
      setOnline(isConnected !== false);
    };
    const subscription = Network.addNetworkStateListener(tell);
    // Android tells a new listener nothing until the connection changes.
    Network.getNetworkStateAsync()
      .then((state) => {
        if (!told) tell(state);
      })
      .catch(() => undefined);
    return () => {
      subscription.remove();
    };
  });
}

// One function for every render: a new one each time would leave and start listening again.
const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);

/** False while the device says it has no connection. */
export const useOnline = () =>
  useSyncExternalStore(
    subscribe,
    () => onlineManager.isOnline(),
    () => true,
  );

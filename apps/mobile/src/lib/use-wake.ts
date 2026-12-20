import { addNetworkStateListener } from 'expo-network';
import { useEffect } from 'react';
import { AppState } from 'react-native';

/**
 * Calls `wake` after the first frame, at each change of connection to connected, and at each
 * return to the app (ADR 0122 d12). Every change counts: out of airplane mode, Android connects
 * before it has a route. `wake` must keep its identity.
 */
export function useWake(wake: () => void) {
  useEffect(() => {
    wake();
    const network = addNetworkStateListener(({ isConnected }) => {
      if (isConnected !== false) wake();
    });
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') wake();
    });
    return () => {
      network.remove();
      app.remove();
    };
  }, [wake]);
}

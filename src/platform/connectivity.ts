import {
  addNetworkStateListener,
  getNetworkStateAsync,
  type NetworkState,
} from 'expo-network';
import { AppState, type AppStateStatus } from 'react-native';

// Unknown counts as online. A wrong "offline" would hold every request until
// the network changes again; a wrong "online" only lets a request fail and
// retry.
export const isReachable = ({
  isConnected,
  isInternetReachable,
}: NetworkState) => isConnected !== false && isInternetReachable !== false;

/** Reports whether the device can reach the internet, now and on each change. */
export function watchConnectivity(
  setOnline: (online: boolean) => void,
): () => void {
  let heard = false;
  let stopped = false;
  const subscription = addNetworkStateListener((state) => {
    heard = true;
    setOnline(isReachable(state));
  });
  // The listener reports changes only, so read the state the app starts in.
  // A failed read keeps the last known state.
  getNetworkStateAsync().then(
    (state) => {
      if (!heard && !stopped) setOnline(isReachable(state));
    },
    () => undefined,
  );
  return () => {
    stopped = true;
    subscription.remove();
  };
}

export const isActive = (status: AppStateStatus) => status === 'active';

/** Reports whether the app is in the foreground on each change. */
export function watchAppFocus(
  setFocused: (focused: boolean) => void,
): () => void {
  const subscription = AppState.addEventListener('change', (status) =>
    setFocused(isActive(status)),
  );
  return () => subscription.remove();
}

import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { watchAppFocus, watchConnectivity } from '@/platform/connectivity';

// A browser already tells TanStack Query about the network and the tab's
// visibility. On a device, expo-network and AppState tell it instead, so
// requests wait while offline and refresh when the app comes back.
export function connectQueryLifecycle(platform = Platform.OS) {
  if (platform === 'web') return;
  onlineManager.setEventListener(watchConnectivity);
  focusManager.setEventListener(watchAppFocus);
}

// Children render at once: nothing waits for the network, and on-device data
// such as Saved never goes through this client.
export function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  useEffect(() => connectQueryLifecycle(), []);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

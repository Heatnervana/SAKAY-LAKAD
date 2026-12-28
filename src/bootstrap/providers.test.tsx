import { focusManager, onlineManager, useQuery } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus, Text } from 'react-native';

import { AppProviders, connectQueryLifecycle } from './providers';

type Listener = (state: { isConnected?: boolean }) => void;

const mockNetwork = { listener: undefined as Listener | undefined };

jest.mock('expo-network', () => ({
  addNetworkStateListener: (listener: Listener) => {
    mockNetwork.listener = listener;
    return { remove: () => undefined };
  },
  // Never answers, as if the device were slow to report.
  getNetworkStateAsync: () => new Promise(() => undefined),
}));

let appStateChange: (status: AppStateStatus) => void = () => undefined;

beforeEach(() => {
  mockNetwork.listener = undefined;
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_type, handler) => {
      appStateChange = handler as typeof appStateChange;
      return { remove: () => undefined };
    });
});

afterEach(() => {
  jest.restoreAllMocks();
  onlineManager.setOnline(true);
  focusManager.setFocused(undefined);
});

function Probe() {
  const { fetchStatus } = useQuery({
    queryKey: ['probe'],
    queryFn: async () => 'answer',
  });
  return <Text>{`Query: ${fetchStatus}`}</Text>;
}

describe('AppProviders', () => {
  it('shows its children before the network state is known', async () => {
    await render(
      <AppProviders>
        <Text>Saved places</Text>
      </AppProviders>,
    );
    expect(screen.getByText('Saved places')).toBeOnTheScreen();
  });

  it('follows the device network and app state', async () => {
    await render(
      <AppProviders>
        <Text>Shell</Text>
      </AppProviders>,
    );
    await act(() => mockNetwork.listener?.({ isConnected: false }));
    expect(onlineManager.isOnline()).toBe(false);
    await act(() => mockNetwork.listener?.({ isConnected: true }));
    expect(onlineManager.isOnline()).toBe(true);
    await act(() => appStateChange('background'));
    expect(focusManager.isFocused()).toBe(false);
    await act(() => appStateChange('active'));
    expect(focusManager.isFocused()).toBe(true);
  });

  it('holds a query while offline and runs it when back online', async () => {
    connectQueryLifecycle('android');
    await act(() => mockNetwork.listener?.({ isConnected: false }));
    await render(
      <AppProviders>
        <Probe />
      </AppProviders>,
    );
    expect(await screen.findByText('Query: paused')).toBeOnTheScreen();
    await act(() => mockNetwork.listener?.({ isConnected: true }));
    expect(await screen.findByText('Query: idle')).toBeOnTheScreen();
  });
});

describe('connectQueryLifecycle', () => {
  it('leaves the browser defaults alone on the web', () => {
    const online = jest.spyOn(onlineManager, 'setEventListener');
    const focus = jest.spyOn(focusManager, 'setEventListener');
    connectQueryLifecycle('web');
    expect(online).not.toHaveBeenCalled();
    expect(focus).not.toHaveBeenCalled();
  });
});

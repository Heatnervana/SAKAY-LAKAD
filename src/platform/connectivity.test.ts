import { AppState, type AppStateStatus } from 'react-native';

import {
  isActive,
  isReachable,
  watchAppFocus,
  watchConnectivity,
} from './connectivity';

type Listener = (state: {
  isConnected?: boolean;
  isInternetReachable?: boolean;
}) => void;

const mockNetwork = {
  listener: undefined as Listener | undefined,
  removed: 0,
  read: jest.fn(),
};

jest.mock('expo-network', () => ({
  addNetworkStateListener: (listener: Listener) => {
    mockNetwork.listener = listener;
    return { remove: () => (mockNetwork.removed += 1) };
  },
  getNetworkStateAsync: () => mockNetwork.read(),
}));

beforeEach(() => {
  mockNetwork.listener = undefined;
  mockNetwork.removed = 0;
  mockNetwork.read.mockReset();
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('isReachable', () => {
  it('is offline only when the device says so', () => {
    expect(isReachable({ isConnected: true, isInternetReachable: true })).toBe(
      true,
    );
    expect(isReachable({ isConnected: false })).toBe(false);
    expect(isReachable({ isConnected: true, isInternetReachable: false })).toBe(
      false,
    );
  });

  it('treats an unknown state as online', () => {
    expect(isReachable({})).toBe(true);
    expect(isReachable({ isConnected: true })).toBe(true);
  });
});

describe('watchConnectivity', () => {
  it('reports the starting state, then each change', async () => {
    mockNetwork.read.mockResolvedValue({ isConnected: false });
    const seen: boolean[] = [];
    watchConnectivity((online) => seen.push(online));
    await settle();
    mockNetwork.listener?.({ isConnected: true, isInternetReachable: true });
    expect(seen).toEqual([false, true]);
  });

  it('lets a change outrank a slower starting read', async () => {
    let finish: (state: object) => void = () => undefined;
    mockNetwork.read.mockReturnValue(
      new Promise((resolve) => (finish = resolve)),
    );
    const seen: boolean[] = [];
    watchConnectivity((online) => seen.push(online));
    mockNetwork.listener?.({ isConnected: false });
    finish({ isConnected: true });
    await settle();
    expect(seen).toEqual([false]);
  });

  it('keeps the last state when the starting read fails', async () => {
    mockNetwork.read.mockRejectedValue(new Error('no network service'));
    const seen: boolean[] = [];
    watchConnectivity((online) => seen.push(online));
    await settle();
    expect(seen).toEqual([]);
  });

  it('stops listening, and ignores a read that finishes after', async () => {
    let finish: (state: object) => void = () => undefined;
    mockNetwork.read.mockReturnValue(
      new Promise((resolve) => (finish = resolve)),
    );
    const seen: boolean[] = [];
    const stop = watchConnectivity((online) => seen.push(online));
    stop();
    finish({ isConnected: false });
    await settle();
    expect(mockNetwork.removed).toBe(1);
    expect(seen).toEqual([]);
  });
});

describe('watchAppFocus', () => {
  it('is focused only while the app is active', () => {
    const statuses: AppStateStatus[] = [
      'active',
      'background',
      'inactive',
      'unknown',
      'extension',
    ];
    expect(statuses.map(isActive)).toEqual([true, false, false, false, false]);
  });

  it('reports each app state change and stops on request', () => {
    const remove = jest.fn();
    let onChange: (status: AppStateStatus) => void = () => undefined;
    const add = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_type, handler) => {
        onChange = handler as typeof onChange;
        return { remove };
      });
    const seen: boolean[] = [];
    const stop = watchAppFocus((focused) => seen.push(focused));
    onChange('background');
    onChange('active');
    stop();
    expect(add).toHaveBeenCalledWith('change', expect.any(Function));
    expect(seen).toEqual([false, true]);
    expect(remove).toHaveBeenCalledTimes(1);
    add.mockRestore();
  });
});

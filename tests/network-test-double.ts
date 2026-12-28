// A device that stays online, for suites that render the whole app.
export const addNetworkStateListener = () => ({ remove: () => undefined });

export const getNetworkStateAsync = async () => ({
  isConnected: true,
  isInternetReachable: true,
});

import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Sakay Lakad · Demo',
  slug: 'sakay-lakad',
  version: '0.1.0',
  scheme: 'sakaylakad-dev',
  userInterfaceStyle: 'automatic',
  android: { package: 'com.sakaylakad.local', allowBackup: false },
  ios: { bundleIdentifier: 'com.sakaylakad.local', supportsTablet: true },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-asset',
    // SQLCipher encrypts the private drafts file; see src/platform/local-database.ts.
    ['expo-sqlite', { enableFTS: false, useSQLCipher: true }],
    'expo-secure-store',
    'expo-status-bar',
    [
      'expo-splash-screen',
      { backgroundColor: '#F2F6F3', dark: { backgroundColor: '#0D1C1E' } },
    ],
  ],
  experiments: { typedRoutes: true },
  updates: { enabled: false },
};

export default config;

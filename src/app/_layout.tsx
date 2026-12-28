import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { getFocusedRouteNameFromRoute } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppProviders } from '@/bootstrap/providers';
import { strings } from '@/shared/strings';
import { routeCopy } from '@/features/routes/presentation/route-copy';
import { useHeaderOptions } from '@/shared/ui/header-options';
import { Text } from '@/shared/ui/primitives';
import { openTabTitle } from '@/shared/ui/tab-bar';
import { useTheme } from '@/shared/ui/theme';

void SplashScreen.preventAutoHideAsync();

// A page opened by its address, or reloaded, keeps Explore beneath it, so the
// header always has a way back.
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const { isDark } = useTheme();
  const headerOptions = useHeaderOptions();
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    SpaceGrotesk_600SemiBold,
    ...Ionicons.font,
  });

  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <AppProviders>
      <SafeAreaProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        {error && <Text accessibilityRole="alert">{strings.fontFallback}</Text>}
        <Stack screenOptions={headerOptions}>
          {/* A page opened over the tabs names the open tab as its way back. */}
          <Stack.Screen
            name="(tabs)"
            options={({ route }) => ({
              headerShown: false,
              title: openTabTitle(getFocusedRouteNameFromRoute(route)),
            })}
          />
          <Stack.Screen
            name="places/[placeId]"
            options={{ title: strings.previewLabel }}
          />
          <Stack.Screen
            name="routes/[routeId]"
            options={{ title: routeCopy.gettingThere }}
          />
          <Stack.Screen
            name="saved-routes/[routeId]"
            options={{ title: strings.savedTab }}
          />
          <Stack.Screen name="contributions" options={{ headerShown: false }} />
          <Stack.Screen name="+not-found" options={{ title: strings.app }} />
        </Stack>
      </SafeAreaProvider>
    </AppProviders>
  );
}

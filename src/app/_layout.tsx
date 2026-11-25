import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { strings } from '@/shared/strings';
import { routeCopy } from '@/features/routes/presentation/route-copy';
import { Text } from '@/shared/ui/primitives';
import { fonts, useTheme } from '@/shared/ui/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { colors, isDark } = useTheme();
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
    <SafeAreaProvider>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {error && <Text accessibilityRole="alert">{strings.fontFallback}</Text>}
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.ground },
          headerStyle: { backgroundColor: colors.ground },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: fonts.heading },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, title: strings.exploreTab }}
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
        <Stack.Screen name="+not-found" options={{ title: strings.app }} />
      </Stack>
    </SafeAreaProvider>
  );
}

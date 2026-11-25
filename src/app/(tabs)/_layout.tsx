import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { strings } from '@/shared/strings';
import { fonts, useTheme } from '@/shared/ui/theme';

export default function TabLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          height: 48 + 20 * fontScale + insets.bottom,
          paddingTop: 8,
          paddingBottom: 8 + insets.bottom,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.strong,
          fontSize: 14,
          lineHeight: 20,
        },
        tabBarAllowFontScaling: true,
        sceneStyle: { backgroundColor: colors.ground },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: strings.exploreTab,
          tabBarAccessibilityLabel: strings.exploreTab,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="compass-outline"
              color={focused ? colors.primary : colors.muted}
              size={size}
              accessible={false}
              aria-hidden
            />
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: strings.savedTab,
          tabBarAccessibilityLabel: strings.savedTab,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="bookmark-outline"
              color={focused ? colors.primary : colors.muted}
              size={size}
              accessible={false}
              aria-hidden
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: strings.profileTab,
          tabBarAccessibilityLabel: strings.profileTab,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="person-outline"
              color={focused ? colors.primary : colors.muted}
              size={size}
              accessible={false}
              aria-hidden
            />
          ),
        }}
      />
    </Tabs>
  );
}

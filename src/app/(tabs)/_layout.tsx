import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabBarLayout, tabLabel, tabTitles } from '@/shared/ui/tab-bar';
import { fonts, useTheme } from '@/shared/ui/theme';
import { useNoParams } from '@/shared/ui/use-no-params';

export default function TabLayout() {
  // Explore, Saved and Profile take no parameters.
  useNoParams();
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
          ...tabBarLayout(fontScale, insets.bottom),
        },
        tabBarLabelStyle: { fontFamily: fonts.strong, ...tabLabel },
        tabBarAllowFontScaling: true,
        sceneStyle: { backgroundColor: colors.ground },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: tabTitles.index,
          tabBarAccessibilityLabel: tabTitles.index,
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
          title: tabTitles.saved,
          tabBarAccessibilityLabel: tabTitles.saved,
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
          title: tabTitles.profile,
          tabBarAccessibilityLabel: tabTitles.profile,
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

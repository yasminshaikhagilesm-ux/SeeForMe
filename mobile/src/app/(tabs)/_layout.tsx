import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';

import { useThemePalette } from '@/hooks/useThemePalette';
import { getLanguagePack } from '@/i18n/strings';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { TOUCH_TARGET_MIN } from '@/theme/tokens';

export default function TabLayout() {
  const { palette } = useThemePalette();
  const lang = usePreferencesStore((s) => s.preferred_language);
  const pack = getLanguagePack(lang);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.textSecondary,
        tabBarStyle: {
          backgroundColor: palette.backgroundSecondary,
          borderTopColor: palette.border,
          minHeight: TOUCH_TARGET_MIN + 16,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: pack.tabs.home,
          tabBarAccessibilityLabel: `${pack.tabs.home} tab, AI Visual Assistant`,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="aperture"
              size={size}
              color={focused ? palette.accent : palette.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: pack.tabs.explore,
          tabBarAccessibilityLabel: `${pack.tabs.explore} tab, Specialized Modules`,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="grid"
              size={size}
              color={focused ? palette.accent : palette.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: pack.tabs.history,
          tabBarAccessibilityLabel: `${pack.tabs.history} tab, Past Assistance Sessions`,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="time"
              size={size}
              color={focused ? palette.accent : palette.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: pack.tabs.profile,
          tabBarAccessibilityLabel: `${pack.tabs.profile} tab, Settings and Contacts`,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="person"
              size={size}
              color={focused ? palette.accent : palette.textSecondary}
            />
          ),
        }}
      />
    </Tabs>
  );
}

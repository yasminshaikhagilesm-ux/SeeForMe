import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useThemePalette } from '@/hooks/useThemePalette';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { palette, mode } = useThemePalette();
  const segments = useSegments();
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const hasCompletedOnboarding = useAuthStore((s) => s.hasCompletedOnboarding);
  const user = useAuthStore((s) => s.user);
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const hydratePrefs = usePreferencesStore((s) => s.hydrate);

  useEffect(() => {
    Promise.all([hydrateAuth(), hydratePrefs()]).finally(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [hydrateAuth, hydratePrefs]);

  useEffect(() => {
    if (!isHydrated) return;
    const first = segments[0];
    if (!hasCompletedOnboarding && first !== 'onboarding') {
      router.replace('/onboarding');
      return;
    }
    if (hasCompletedOnboarding && !user && first !== 'auth' && first !== 'onboarding') {
      router.replace('/auth');
    }
  }, [isHydrated, hasCompletedOnboarding, user, segments]);

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.backgroundPrimary },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding/index" />
        <Stack.Screen name="auth/index" />
        <Stack.Screen name="module/[id]" />
        <Stack.Screen name="human-connect/index" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
          },
        },
      })
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <RootNavigator />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

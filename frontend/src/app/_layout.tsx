import '../global.css';

import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  useFonts,
} from '@expo-google-fonts/figtree';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/toast';
import { iconFonts } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { envError } from '@/lib/env';
import { AppLock } from '@/providers/app-lock';
import { AuthProvider, useAuth } from '@/providers/auth-provider';

SplashScreen.preventAutoHideAsync();

// Refetch stale queries when the app returns to the foreground on native.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (status) => focusManager.setFocused(status === 'active'));
}

function RootNavigator() {
  const { isLoading } = useAuth();
  const [fontsLoaded] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    ...iconFonts,
  });
  const ready = fontsLoaded && !isLoading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <AppLock>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="welcome" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="(app)" />
      </Stack>
    </AppLock>
  );
}

function MissingConfig() {
  return (
    <View className="flex-1 items-center justify-center gap-md bg-surface-2 p-2xl">
      <Text variant="headline-md">Supabase isn’t configured</Text>
      <Text variant="body-md" className="text-center text-ink-2">
        Copy frontend/.env.example to frontend/.env and set EXPO_PUBLIC_SUPABASE_URL and
        EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo.
      </Text>
      <Text variant="body-sm" className="text-center text-danger">
        {envError}
      </Text>
    </View>
  );
}

export default function RootLayout() {
  useEffect(() => {
    if (envError) SplashScreen.hideAsync();
  }, []);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1 },
        },
      }),
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <StatusBar style="dark" />
            {/* On wide web viewports the app keeps the 390–448px mobile column from the design. */}
            <View className="flex-1 bg-surface-2">
              <View className="w-full max-w-md flex-1 self-center overflow-hidden bg-background web:border-x web:border-line">
                {envError ? <MissingConfig /> : <RootNavigator />}
              </View>
            </View>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

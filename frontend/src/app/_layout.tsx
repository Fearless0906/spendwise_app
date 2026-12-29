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
import { ThemeProvider, useColors, useTheme } from '@/providers/theme-provider';

SplashScreen.preventAutoHideAsync();

// Refetch stale queries when the app returns to the foreground on native.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (status) => focusManager.setFocused(status === 'active'));
}

function RootNavigator() {
  const { isLoading } = useAuth();
  const colors = useColors();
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
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="welcome" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="(app)" />
        <Stack.Screen name="subscription" options={{ animation: 'slide_from_bottom' }} />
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

/** Applies the chosen palette to everything inside it, including toasts. */
function ThemedRoot({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View className="flex-1 bg-background" style={theme.vars}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {children}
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
          <ThemeProvider>
            <ThemedRoot>
              <ToastProvider>{envError ? <MissingConfig /> : <RootNavigator />}</ToastProvider>
            </ThemedRoot>
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

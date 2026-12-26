import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from './database.types';
import { env } from './env';

export const supabase = createClient<Database>(
  env?.EXPO_PUBLIC_SUPABASE_URL ?? 'http://localhost:54321',
  env?.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'missing-anon-key',
  {
    auth: {
      ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
      // Email links carry a one-time code that only the device that asked for it can use.
      flowType: 'pkce',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  },
);

// Supabase only refreshes tokens while the app is foregrounded on native.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

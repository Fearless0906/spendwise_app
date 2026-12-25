import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { z } from 'zod';

import { supabase } from '@/lib/supabase';

const REMEMBERED_ACCOUNT_KEY = 'spendwise:remembered-account';

const rememberedAccountSchema = z.object({
  name: z.string(),
  email: z.string(),
  balance: z.number(),
  currency: z.string(),
});
export type RememberedAccount = z.infer<typeof rememberedAccountSchema>;

type AuthContextValue = {
  session: Session | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({ session: null, isLoading: true, signOut: async () => {} });

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => setIsLoading(false));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession((previous) => {
        // A different user (or sign-out) must never see the previous user's cached data.
        if (previous?.user.id !== next?.user.id) queryClient.clear();
        return next;
      });
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return <AuthContext.Provider value={{ session, isLoading, signOut }}>{children}</AuthContext.Provider>;
}

/** The last account used on this device, for the "Welcome Back, Alex" sign-in card. */
export async function loadRememberedAccount() {
  try {
    const raw = await AsyncStorage.getItem(REMEMBERED_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = rememberedAccountSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function saveRememberedAccount(account: RememberedAccount) {
  await AsyncStorage.setItem(REMEMBERED_ACCOUNT_KEY, JSON.stringify(account));
}

export async function forgetRememberedAccount() {
  await AsyncStorage.removeItem(REMEMBERED_ACCOUNT_KEY);
}

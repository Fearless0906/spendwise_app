import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/brand-logo';
import { Button, LinkButton } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { isAppLockPaused, onAppLockOverdue } from '@/lib/app-lock-pause';
import { authenticate } from '@/lib/biometrics';
import { useBiometricSupport, useProfile } from '@/lib/queries';
import { supabase } from '@/lib/supabase';

import { useAuth } from './auth-provider';

const lockFlagKey = (userId: string) => `spendwise:biometric-lock:${userId}`;

/**
 * Enforces the "Biometric Lock" setting: a signed-in user must pass Face ID / fingerprint
 * (or the device passcode) when the app starts and whenever it returns from the background.
 * Does nothing where biometrics are unavailable, including web.
 */
export function AppLock({ children }: { children: React.ReactNode }) {
  const { session, signOut } = useAuth();
  const userId = session?.user.id ?? null;
  const support = useBiometricSupport();
  const profile = useProfile({ enabled: Boolean(userId) && support.data?.available === true });
  const [cachedFlag, setCachedFlag] = useState<{ userId: string; enabled: boolean } | null>(null);
  const [unlockedFor, setUnlockedFor] = useState<string | null>(null);
  const [authenticating, setAuthenticating] = useState(false);
  const authInFlight = useRef(false);
  const autoPrompted = useRef(false);

  // The profile arrives after a network round trip, so the last known setting is cached
  // locally and enforced on cold start before the profile loads.
  const profileFlag = profile.data?.biometric_lock;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    AsyncStorage.getItem(lockFlagKey(userId)).then((value) => {
      if (!cancelled) setCachedFlag({ userId, enabled: value === '1' });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);
  useEffect(() => {
    if (userId && profileFlag !== undefined) AsyncStorage.setItem(lockFlagKey(userId), profileFlag ? '1' : '0');
  }, [userId, profileFlag]);

  // Signing in (password, Face ID or passkey) already proves presence, so it unlocks.
  // Restoring a saved session on launch emits INITIAL_SESSION instead and stays locked.
  useEffect(() => {
    let previousUserId: string | null = null;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      const nextUserId = next?.user.id ?? null;
      if (event === 'SIGNED_IN' && nextUserId && previousUserId !== nextUserId) setUnlockedFor(nextUserId);
      previousUserId = nextUserId;
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const lock = () => {
      setUnlockedFor(null);
      autoPrompted.current = false;
    };
    const subscription = AppState.addEventListener('change', (state) => {
      // Android's passcode fallback briefly backgrounds the app; don't re-lock mid-prompt.
      // Nor while the gallery, camera or share sheet the app opened is on screen.
      if (state === 'background' && !authInFlight.current && !isAppLockPaused()) lock();
    });
    const stopWatching = onAppLockOverdue(lock);
    return () => {
      subscription.remove();
      stopWatching();
    };
  }, []);

  const lockEnabled = profileFlag ?? (cachedFlag?.userId === userId ? cachedFlag?.enabled : undefined);
  const enforced = Boolean(userId) && support.data?.available === true;
  const pending = enforced && lockEnabled === undefined && !profile.isError;
  const locked = enforced && (lockEnabled === true || pending) && unlockedFor !== userId;
  const label = support.data?.label ?? 'Face ID';

  const unlock = async () => {
    if (!userId || authInFlight.current) return;
    authInFlight.current = true;
    setAuthenticating(true);
    try {
      if (await authenticate('Unlock SpendWise')) setUnlockedFor(userId);
    } finally {
      authInFlight.current = false;
      setAuthenticating(false);
    }
  };

  useEffect(() => {
    if (locked && !pending && !autoPrompted.current && AppState.currentState === 'active') {
      autoPrompted.current = true;
      void unlock();
    }
  });

  return (
    <View className="flex-1">
      <View
        className="flex-1"
        importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={locked}
      >
        {children}
      </View>
      {locked && <LockScreen label={label} pending={pending} busy={authenticating} onUnlock={unlock} onSignOut={signOut} />}
    </View>
  );
}

function LockScreen({
  label,
  pending,
  busy,
  onUnlock,
  onSignOut,
}: {
  label: string;
  pending: boolean;
  busy: boolean;
  onUnlock: () => void;
  onSignOut: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityViewIsModal
      className="absolute inset-0 items-center justify-center gap-2xl bg-background px-page-margin"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}
    >
      <View className="items-center gap-md">
        <BrandLogo size={96} />
        <Text variant="label-md" className="uppercase tracking-widest text-on-primary-soft">
          SpendWise
        </Text>
        <Text variant="headline-md">App Locked</Text>
        <Text variant="body-md" className="text-center text-ink-2">
          Use {label} to see your balances and transactions.
        </Text>
      </View>
      {!pending && (
        <View className="w-full gap-lg">
          <Button label={`Unlock with ${label}`} icon="lock" loading={busy} onPress={onUnlock} />
          <View className="items-center">
            <LinkButton label="Sign out instead" onPress={onSignOut} />
          </View>
        </View>
      )}
    </View>
  );
}

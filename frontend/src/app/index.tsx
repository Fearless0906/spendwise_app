import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModalAppBar } from '@/components/app-bar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Card } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import { formatMoney } from '@/lib/format';
import { useProfile, useWallets } from '@/lib/queries';
import { useAuth } from '@/providers/auth-provider';
import { colors } from '@/theme/colors';

/** Launch screen: brand hero, wallet sync progress, then "Open SpendWise". */
export default function LaunchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const signedIn = Boolean(session);
  const wallets = useWallets({ enabled: signedIn });
  const profile = useProfile({ enabled: signedIn });
  const [progress] = useState(() => new Animated.Value(0.1));
  const [elapsed, setElapsed] = useState(0);

  const synced = !signedIn || (wallets.isSuccess && profile.isSuccess);
  const total = (wallets.data ?? []).reduce((sum, w) => sum + w.balance, 0);
  const currency = profile.data?.currency ?? 'USD';

  useEffect(() => {
    Animated.timing(progress, { toValue: synced ? 1 : 0.75, duration: 600, useNativeDriver: false }).start();
  }, [progress, synced]);

  useEffect(() => {
    if (synced) return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [synced]);

  const open = () => {
    if (!signedIn) return router.replace('/sign-in');
    router.replace(profile.data && !profile.data.onboarded ? '/welcome' : '/dashboard');
  };

  const items = signedIn
    ? [
        ...(wallets.data ?? []).slice(0, 3).map((w) => ({ key: w.id, label: w.name, value: formatMoney(w.balance, currency) })),
        ...(profile.data ? [{ key: 'budget', label: 'Monthly Budget', value: formatMoney(profile.data.monthly_budget, currency) }] : []),
      ]
    : [];

  return (
    <View className="flex-1 bg-background">
      <ModalAppBar title="Launch Screen" step="Step 1 of 1" onClose={open} />
      <ScrollView
        contentContainerClassName="flex-grow justify-between gap-2xl px-page-margin py-2xl"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <View className="items-center gap-lg pt-lg">
          <View className="h-20 w-20 items-center justify-center rounded-xl bg-primary shadow-sm">
            <Icon name="account_balance_wallet" size={40} color="on-primary" filled />
          </View>
          <View className="items-center gap-xs">
            <Text variant="display-lg-mobile">SpendWise</Text>
            <Text variant="body-md" numeric className="max-w-xs text-center text-ink-2">
              {signedIn
                ? synced
                  ? `Your financial dashboard is ready with balance ${formatMoney(total, currency)}`
                  : 'Loading your financial dashboard…'
                : 'Track spending, budgets and wallets in one calm place'}
            </Text>
          </View>
          <View className="w-full max-w-xs gap-xs pt-sm">
            <View className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <Animated.View
                style={{
                  height: '100%',
                  borderRadius: 9999,
                  backgroundColor: colors.primary,
                  width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                }}
              />
            </View>
            <View className="flex-row items-center justify-between">
              <Text variant="label-sm" className="text-ink-2">
                {signedIn ? (synced ? 'Wallets synced' : 'Syncing wallets...') : 'Ready'}
              </Text>
              <Text variant="label-sm" numeric className="text-ink-2">
                00:{String(Math.max(1, elapsed)).padStart(2, '0')}
              </Text>
            </View>
          </View>
        </View>

        {items.length > 0 && (
          <View accessibilityLabel="Synced financial accounts" className="gap-sm">
            {items.map((item) => (
              <Card key={item.key} className="flex-row items-center justify-between p-md">
                <View className="flex-row items-center gap-md">
                  <Icon name="check_circle" size={20} color="on-primary-soft" />
                  <Text variant="title-md">{item.label}</Text>
                </View>
                <Text variant="body-sm" numeric className="text-ink-2">
                  {item.value}
                </Text>
              </Card>
            ))}
          </View>
        )}

        <Button label="Open SpendWise" trailingIcon="arrow_forward" onPress={open} disabled={!synced} />
      </ScrollView>
    </View>
  );
}

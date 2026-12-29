import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { CardSheet } from '@/components/card-sheet';
import { useToast } from '@/components/toast';
import { Button, IconButton, LinkButton } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/cn';
import { DEFAULT_CURRENCY, formatMoney } from '@/lib/format';
import { useProfile } from '@/lib/queries';
import { useAuth } from '@/providers/auth-provider';
import { useColors } from '@/providers/theme-provider';

// Display prices only: no store billing is connected yet.
const PLANS = {
  annual: { label: 'Annual', price: '₱3,499', period: 'per year (₱292/mo)', renewal: '₱3,499/year' },
  monthly: { label: 'Monthly', price: '₱389', period: 'per month', renewal: '₱389/month' },
} as const;

type PlanKey = keyof typeof PLANS;

// Selection only: no payment provider is connected, so no account or card details are collected.
const PAYMENT_METHODS: { key: string; label: string; hint: string; icon: IconName }[] = [
  { key: 'gcash', label: 'GCash', hint: 'Pay from your GCash wallet', icon: 'account_balance_wallet' },
  { key: 'maya', label: 'Maya', hint: 'Pay from your Maya wallet', icon: 'payments' },
  { key: 'card', label: 'Credit or Debit Card', hint: 'Visa, Mastercard', icon: 'payment' },
];

const FEATURES = [
  {
    title: 'Unlimited Wallets & Bank Sync',
    body: 'Connect checking, savings, and cards beyond the 3-wallet limit.',
  },
  {
    title: 'Smart Recurring & Bill Alerts',
    body: 'Get notified before subscriptions renew or budgets pass 80%.',
  },
  {
    title: 'Custom Export Templates',
    body: 'Export tax-ready CSV, Excel, and PDF reports anytime.',
  },
  {
    title: 'Receipt Scanning & Split Bills',
    body: 'Auto-extract merchant totals and split shared expenses.',
  },
];

export default function SubscriptionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const colors = useColors();
  const { session } = useAuth();
  const profile = useProfile();
  const [planKey, setPlanKey] = useState<PlanKey>('annual');
  const plan = PLANS[planKey];
  const [methodKey, setMethodKey] = useState(PAYMENT_METHODS[0].key);
  const method = PAYMENT_METHODS.find((m) => m.key === methodKey) ?? PAYMENT_METHODS[0];

  const [cardOpen, setCardOpen] = useState(false);
  const [cardLast4, setCardLast4] = useState<string | null>(null);

  if (!session) return <Redirect href="/sign-in" />;

  const budget = profile.data
    ? `${formatMoney(profile.data.monthly_budget, profile.data.currency ?? DEFAULT_CURRENCY)} `
    : '';

  return (
    <View className="flex-1 bg-background">
      <View className="border-b border-line" style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center gap-md px-page-margin py-md">
          <IconButton
            icon="close"
            size={44}
            accessibilityLabel="Close"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
          />
          <Text variant="title-lg" numberOfLines={1} className="flex-1">
            SpendWise Pro
          </Text>
          <View className="rounded-full bg-surface-2 px-md py-xs">
            <Text variant="label-md" className="text-ink-2">
              Free Plan
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerClassName="gap-xl px-page-margin py-xl"
      >
        <View className="items-center gap-md">
          <View className="h-14 w-14 items-center justify-center rounded-[18px] border border-primary/30 bg-primary-soft">
            {/* Solid briefcase and checks: the icon font subset has no filled glyph for them. */}
            <Svg width={30} height={30} viewBox="0 0 24 24">
              <Path
                fill={colors['on-primary-soft']}
                d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v11c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6 0h-4V4h4v2z"
              />
            </Svg>
          </View>
          <Text variant="display-lg-mobile" className="text-center">
            {'Upgrade to\nSpendWise Pro'}
          </Text>
          <Text variant="body-md" className="px-md text-center text-ink-2">
            Automate your {budget}monthly budget, connect unlimited wallets, and export audit-ready reports.
          </Text>
        </View>

        <View accessibilityRole="tablist" className="flex-row rounded-full border border-line bg-surface-2 p-xs">
          {(Object.keys(PLANS) as PlanKey[]).map((key) => {
            const selected = key === planKey;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setPlanKey(key)}
                className={cn(
                  'flex-1 flex-row items-center justify-center gap-sm rounded-full border py-sm',
                  selected ? 'border-line bg-surface' : 'border-transparent',
                )}
              >
                <Text variant="label-lg" className={selected ? 'text-ink' : 'text-ink-2'}>
                  {PLANS[key].label}
                </Text>
                {key === 'annual' && (
                  <View className="rounded-full bg-primary-soft px-sm">
                    <Text variant="label-md" className="text-on-primary-soft">
                      Save 25%
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <View className="gap-md rounded-[24px] border-2 border-primary bg-surface p-xl">
          <View className="flex-row items-end justify-between gap-md">
            <View className="min-w-0 flex-1 items-start gap-sm">
              <View className="rounded-full bg-primary-soft px-md py-xs">
                <Text variant="label-md" className="text-on-primary-soft">
                  14-Day Free Trial
                </Text>
              </View>
              <Text variant="title-lg">Pro Membership</Text>
            </View>
            <View className="items-end">
              <Text variant="display-lg-mobile" numeric>
                {plan.price}
              </Text>
              <Text variant="body-sm" numeric className="text-ink-2">
                {plan.period}
              </Text>
            </View>
          </View>

          <View className="h-px bg-line" />

          {FEATURES.map((feature) => (
            <View key={feature.title} className="flex-row gap-md">
              <View className="mt-[1px] h-5 w-5 items-center justify-center rounded-full bg-on-primary-soft">
                <Icon name="check" size={14} color="primary-soft" />
              </View>
              <View className="min-w-0 flex-1">
                <Text variant="title-md">{feature.title}</Text>
                <Text variant="body-sm" className="text-ink-2">
                  {feature.body}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View accessibilityRole="radiogroup" className="gap-sm">
          <Text variant="title-lg">Payment Method</Text>
          {PAYMENT_METHODS.map((m) => {
            const selected = m.key === methodKey;
            return (
              <Pressable
                key={m.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  setMethodKey(m.key);
                  if (m.key === 'card') setCardOpen(true);
                }}
                className={cn(
                  'flex-row items-center gap-md rounded-[20px] border-2 bg-surface p-lg',
                  selected ? 'border-primary' : 'border-line',
                )}
              >
                <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-soft">
                  <Icon name={m.icon} size={20} color="on-primary-soft" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text variant="title-md">{m.label}</Text>
                  <Text variant="body-sm" className="text-ink-2">
                    {m.key === 'card' && cardLast4 ? `Card ending in ${cardLast4}` : m.hint}
                  </Text>
                </View>
                <View
                  className={cn(
                    'h-5 w-5 items-center justify-center rounded-full border-2',
                    selected ? 'border-primary' : 'border-line',
                  )}
                >
                  {selected && <View className="h-2.5 w-2.5 rounded-full bg-primary" />}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View className="flex-row items-center justify-between gap-md rounded-[20px] border border-line bg-surface-2 p-lg">
          <View className="min-w-0 flex-1">
            <Text variant="title-md">Current: Free Plan</Text>
            <Text variant="body-sm" className="text-ink-2">
              Up to 3 active wallets · Standard CSV export
            </Text>
          </View>
          <Text variant="label-lg" numeric className="text-ink-2">
            ₱0.00
          </Text>
        </View>
      </ScrollView>

      <View className="gap-sm border-t border-line px-page-margin pt-lg" style={{ paddingBottom: insets.bottom + 12 }}>
        <Button label="Start 14-Day Free Trial" onPress={() => toast.show(`${method.label} payments aren’t connected yet`)} />
        <View className="flex-row flex-wrap items-center justify-between gap-sm px-xs">
          <Text variant="body-sm" numeric className="text-ink-2">
            Then {plan.renewal} · Cancel anytime
          </Text>
          <LinkButton label="Restore Purchases" onPress={() => toast.show('No purchases to restore')} />
        </View>
      </View>

      <CardSheet visible={cardOpen} onClose={() => setCardOpen(false)} onDone={setCardLast4} />
    </View>
  );
}
